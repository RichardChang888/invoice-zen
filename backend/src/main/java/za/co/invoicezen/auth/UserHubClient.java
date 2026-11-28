package za.co.invoicezen.auth;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.time.Instant;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.util.LinkedMultiValueMap;
import java.util.function.Supplier;

@Component
public class UserHubClient {
  private final RestClient http;
  private final String clientId;
  private final String clientSecret;
  private String serviceToken;
  private Instant serviceTokenExpiresAt = Instant.EPOCH;

  public UserHubClient(@Value("${invoicezen.userhub.base-url}") String baseUrl,
      @Value("${invoicezen.userhub.client-id}") String clientId,
      @Value("${invoicezen.userhub.client-secret}") String clientSecret) {
    this.http = RestClient.builder().baseUrl(baseUrl).build();
    this.clientId = clientId;
    this.clientSecret = clientSecret;
  }

  @JsonIgnoreProperties(ignoreUnknown = true)
  public record Tokens(UUID userId, String username, String applicationCode,
      boolean passwordChangeRequired, String accessToken, String refreshToken,
      long expiresIn, long refreshExpiresIn) {}
  @JsonIgnoreProperties(ignoreUnknown = true)
  public record Profile(UUID id, String username, String email, String firstName, String middleName,
      String lastName, String mobileNumber, String status, boolean enabled, Instant createdAt) {
    public String fullName() {
      return String.join(" ", java.util.stream.Stream.of(firstName, middleName, lastName)
          .filter(value -> value != null && !value.isBlank()).toList());
    }
  }
  @JsonIgnoreProperties(ignoreUnknown = true)
  private record ServiceToken(String access_token, long expires_in) {}

  public Profile register(String fullName, String email, String phone, String password) {
    var names = names(fullName);
    var body = Map.of("username", email.trim().toLowerCase(), "email", email.trim().toLowerCase(),
        "password", password, "firstName", names[0], "lastName", names[1],
        "mobileNumber", phone == null ? "" : phone.trim(), "applicationCode", "invoiceZen");
    return post("/api/v1/registrations", body, Profile.class);
  }

  public Tokens authenticate(String login, String password) {
    return post("/api/v1/auth/authenticate", Map.of("login", login.trim(), "password", password,
        "applicationCode", "invoiceZen", "deviceInformation", "InvoiceZen web"), Tokens.class);
  }
  public Tokens refresh(String refreshToken) { return post("/api/v1/auth/refresh", Map.of("refreshToken", refreshToken), Tokens.class); }
  public void logout(String refreshToken) { postVoid("/api/v1/auth/logout", Map.of("refreshToken", refreshToken)); }
  public void changePassword(String login, String currentPassword, String newPassword) {
    postVoid("/api/v1/auth/change-password", Map.of("login", login, "currentPassword", currentPassword,
        "newPassword", newPassword, "applicationCode", "invoiceZen"));
  }
  public Profile profile(UUID id) { return get("/api/v1/users/" + id, Profile.class); }
  public byte[] profilePhoto(UUID id) { return get("/api/v1/users/" + id + "/photo", byte[].class); }
  public void updateProfilePhoto(UUID id, byte[] data, String contentType) { retryAfterScopeChange(() -> { http.put().uri("/api/v1/users/" + id + "/photo").header(HttpHeaders.AUTHORIZATION, bearer()).header("X-Actor", "invoiceZen").contentType(MediaType.parseMediaType(contentType)).body(data).retrieve().toBodilessEntity();return null; }); }
  public void removeProfilePhoto(UUID id) { retryAfterScopeChange(() -> { http.delete().uri("/api/v1/users/" + id + "/photo").header(HttpHeaders.AUTHORIZATION, bearer()).header("X-Actor", "invoiceZen").retrieve().toBodilessEntity();return null; }); }
  public Profile updateProfile(UUID id, String fullName, String email, String phone) {
    var names = names(fullName);
    return patch("/api/v1/users/" + id, Map.of("email", email.trim().toLowerCase(), "firstName", names[0],
        "lastName", names[1], "mobileNumber", phone == null ? "" : phone.trim()), Profile.class);
  }

  private <T> T get(String path, Class<T> type) { return retryAfterScopeChange(() -> http.get().uri(path).header(HttpHeaders.AUTHORIZATION, bearer()).retrieve().body(type)); }
  private <T> T post(String path, Object body, Class<T> type) { return retryAfterScopeChange(() -> http.post().uri(path).header(HttpHeaders.AUTHORIZATION, bearer()).contentType(MediaType.APPLICATION_JSON).body(body).retrieve().body(type)); }
  private void postVoid(String path, Object body) { retryAfterScopeChange(() -> { http.post().uri(path).header(HttpHeaders.AUTHORIZATION, bearer()).contentType(MediaType.APPLICATION_JSON).body(body).retrieve().toBodilessEntity(); return null; }); }
  private <T> T patch(String path, Object body, Class<T> type) { return retryAfterScopeChange(() -> http.patch().uri(path).header(HttpHeaders.AUTHORIZATION, bearer()).header("X-Actor", "invoiceZen").contentType(MediaType.APPLICATION_JSON).body(body).retrieve().body(type)); }
  private <T> T retryAfterScopeChange(Supplier<T> request) {
    try { return request.get(); }
    catch (HttpClientErrorException.Forbidden denied) {
      clearServiceToken();
      return request.get();
    }
  }
  private synchronized void clearServiceToken() { serviceToken = null; serviceTokenExpiresAt = Instant.EPOCH; }
  private synchronized String bearer() {
    if (Instant.now().isAfter(serviceTokenExpiresAt.minusSeconds(30))) {
      var form = new LinkedMultiValueMap<String, String>(); form.add("grant_type", "client_credentials"); form.add("client_id", clientId); form.add("client_secret", clientSecret);
      var response = http.post().uri("/oauth2/token").contentType(MediaType.APPLICATION_FORM_URLENCODED)
          .body(form).retrieve().body(ServiceToken.class);
      if (response == null || response.access_token() == null) throw new IllegalStateException("UserHub did not issue a service token");
      serviceToken = response.access_token(); serviceTokenExpiresAt = Instant.now().plusSeconds(response.expires_in());
    }
    return "Bearer " + serviceToken;
  }
  private String[] names(String fullName) { var clean = fullName.trim(); var split = clean.indexOf(' '); return split < 0 ? new String[]{clean, ""} : new String[]{clean.substring(0, split), clean.substring(split + 1).trim()}; }
}
