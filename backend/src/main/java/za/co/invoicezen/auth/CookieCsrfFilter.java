package za.co.invoicezen.auth;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Set;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class CookieCsrfFilter extends OncePerRequestFilter {
  static final String COOKIE = "INVOICEZEN-XSRF-TOKEN";
  static final String HEADER = "X-XSRF-TOKEN";
  private static final Set<String> SAFE = Set.of("GET", "HEAD", "OPTIONS", "TRACE");

  @Override protected boolean shouldNotFilter(HttpServletRequest request) {
    return SAFE.contains(request.getMethod()) || !request.getRequestURI().startsWith("/api/")
        || request.getRequestURI().equals("/api/auth/csrf")
        || request.getHeader("Authorization") != null;
  }

  @Override protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
      FilterChain chain) throws ServletException, IOException {
    var cookie = cookie(request, COOKIE);
    var header = request.getHeader(HEADER);
    if (cookie == null || header == null || !MessageDigest.isEqual(
        cookie.getBytes(StandardCharsets.UTF_8), header.getBytes(StandardCharsets.UTF_8))) {
      response.setStatus(HttpServletResponse.SC_FORBIDDEN);
      response.setContentType("application/json");
      response.getWriter().write("{\"status\":403,\"message\":\"Request security token is missing or invalid.\"}");
      return;
    }
    chain.doFilter(request, response);
  }

  private String cookie(HttpServletRequest request, String name) {
    if (request.getCookies() != null) for (Cookie cookie : request.getCookies())
      if (name.equals(cookie.getName())) return cookie.getValue();
    return null;
  }
}
