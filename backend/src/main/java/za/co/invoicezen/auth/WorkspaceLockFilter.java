package za.co.invoicezen.auth;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.util.UUID;
import org.springframework.http.MediaType;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class WorkspaceLockFilter extends OncePerRequestFilter {
  private final CompanyUserRepository members;

  public WorkspaceLockFilter(CompanyUserRepository members) {
    this.members = members;
  }

  @Override
  protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    var path = request.getRequestURI();
    if (allowedWhileLocked(request, path)) {
      chain.doFilter(request, response);
      return;
    }
    var authentication = SecurityContextHolder.getContext().getAuthentication();
    if (authentication != null && authentication.getPrincipal() instanceof Jwt jwt) {
      var member = members.findById(UUID.fromString(jwt.getSubject()));
      if (member.isPresent() && member.get().workspaceLocked) {
        response.setStatus(423);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.getWriter().write("{\"status\":423,\"message\":\"Workspace is locked\"}");
        return;
      }
    }
    chain.doFilter(request, response);
  }

  private boolean allowedWhileLocked(HttpServletRequest request, String path) {
    return (path.equals("/api/profile/lock") && request.getMethod().equals("GET"))
        || (path.equals("/api/profile/lock/verify") && request.getMethod().equals("POST"))
        || (path.equals("/api/profile/photo") && request.getMethod().equals("GET"))
        || path.equals("/api/auth/me")
        || path.equals("/api/auth/session-settings")
        || path.equals("/api/auth/refresh")
        || path.equals("/api/auth/logout")
        || path.equals("/api/auth/csrf");
  }
}
