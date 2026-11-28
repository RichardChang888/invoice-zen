package za.co.invoicezen.common;
import java.time.Instant;
import java.util.Map;
import org.springframework.http.*;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
@RestControllerAdvice public class ApiExceptionHandler {
  @ExceptionHandler(IllegalArgumentException.class) ResponseEntity<?> invalid(IllegalArgumentException ex) { return error(HttpStatus.BAD_REQUEST, ex.getMessage()); }
  @ExceptionHandler(MethodArgumentNotValidException.class) ResponseEntity<?> invalid(MethodArgumentNotValidException ex) { var first=ex.getBindingResult().getFieldErrors().stream().findFirst(); return error(HttpStatus.BAD_REQUEST, first.map(e -> e.getField()+" "+e.getDefaultMessage()).orElse("Invalid request")); }
  @ExceptionHandler(ResourceNotFoundException.class) ResponseEntity<?> missing(ResourceNotFoundException ex) { return error(HttpStatus.NOT_FOUND, ex.getMessage()); }
  @ExceptionHandler(IllegalStateException.class) ResponseEntity<?> forbidden(IllegalStateException ex) { return error(HttpStatus.FORBIDDEN, ex.getMessage()); }
  @ExceptionHandler(RateLimitException.class)
  ResponseEntity<?> limited(RateLimitException ex) {
    return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
        .header(HttpHeaders.RETRY_AFTER, String.valueOf(ex.retryAfterSeconds()))
        .body(Map.of(
            "timestamp", Instant.now(),
            "status", HttpStatus.TOO_MANY_REQUESTS.value(),
            "message", ex.getMessage(),
            "retryAfterSeconds", ex.retryAfterSeconds()));
  }
  @ExceptionHandler(ObjectOptimisticLockingFailureException.class) ResponseEntity<?> conflict(ObjectOptimisticLockingFailureException ex){return error(HttpStatus.CONFLICT,"This record changed while you were working. Reload it and try again.");}
  @ExceptionHandler(HttpStatusCodeException.class) ResponseEntity<?> userHub(HttpStatusCodeException ex) { var message="UserHub could not complete the request";var body=ex.getResponseBodyAsString();var marker="\"message\":\"";var start=body.indexOf(marker);if(start>=0){start+=marker.length();var end=body.indexOf('"',start);if(end>start)message=body.substring(start,end);}return ResponseEntity.status(ex.getStatusCode()).body(Map.of("timestamp",Instant.now(),"status",ex.getStatusCode().value(),"message",message)); }
  private ResponseEntity<?> error(HttpStatus status,String message){ return ResponseEntity.status(status).body(Map.of("timestamp", Instant.now(),"status",status.value(),"message",message)); }
}
