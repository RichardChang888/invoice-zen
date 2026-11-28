package za.co.invoicezen.common;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.*;
@Configuration public class WebConfig implements WebMvcConfigurer {
  @Value("${invoicezen.cors.allowed-origins:http://localhost:5173}") String origins;
  public void addCorsMappings(CorsRegistry registry){ registry.addMapping("/api/**").allowedOrigins(origins.split(",")).allowedMethods("GET","POST","PUT","PATCH","DELETE","OPTIONS").allowedHeaders("*"); }
}
