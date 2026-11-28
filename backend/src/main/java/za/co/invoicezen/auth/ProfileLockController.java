package za.co.invoicezen.auth;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import java.time.Instant;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.*;
import za.co.invoicezen.common.RateLimitException;

@RestController
@RequestMapping("/api/profile/lock")
public class ProfileLockController {
  private final CurrentUser current;
  private final CompanyUserRepository members;
  private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(12);

  public ProfileLockController(CurrentUser current, CompanyUserRepository members) {
    this.current = current;
    this.members = members;
  }

  public record PinRequest(@NotBlank @Pattern(regexp = "\\d{4}", message = "must be exactly 4 digits") String pin) {}

  @GetMapping
  public Map<String, Boolean> status() {
    var member = current.get();
    var hash = member.lockPasswordHash;
    return Map.of("configured", hash != null && !hash.isBlank(), "locked", member.workspaceLocked);
  }

  @PutMapping
  public Map<String, Boolean> configure(@Valid @RequestBody PinRequest request) {
    var member = current.get();
    member.lockPasswordHash = encoder.encode(request.pin());
    member.lockFailedAttempts = 0;
    member.lockBlockedUntil = null;
    member.lockoutLevel = 0;
    member.updatedAt = Instant.now();
    members.save(member);
    return Map.of("configured", true);
  }

  @PostMapping("/activate")
  public ResponseEntity<Void> activate() {
    var member = current.get();
    if (member.lockPasswordHash == null || member.lockPasswordHash.isBlank()) {
      throw new IllegalStateException("Set up your personal lock PIN first");
    }
    member.workspaceLocked = true;
    member.updatedAt = Instant.now();
    members.save(member);
    return ResponseEntity.noContent().build();
  }

  @PostMapping("/verify")
  public ResponseEntity<Void> verify(@Valid @RequestBody PinRequest request) {
    var member = current.get();
    var now = Instant.now();
    if (member.lockBlockedUntil != null && member.lockBlockedUntil.isAfter(now)) {
      throw new RateLimitException(secondsUntil(now, member.lockBlockedUntil));
    }
    var hash = member.lockPasswordHash;
    if (hash == null || !encoder.matches(request.pin(), hash)) {
      if (member.lockoutLevel > 0) {
        block(member, now, 10 * 60L, 2);
        throw new RateLimitException(10 * 60L);
      }
      member.lockFailedAttempts++;
      if (member.lockFailedAttempts >= 5) {
        block(member, now, 30L, 1);
        throw new RateLimitException(30L);
      }
      member.updatedAt = now;
      members.save(member);
      throw new IllegalArgumentException("Lock PIN is incorrect");
    }
    member.lockFailedAttempts = 0;
    member.lockBlockedUntil = null;
    member.lockoutLevel = 0;
    member.workspaceLocked = false;
    member.updatedAt = Instant.now();
    members.save(member);
    return ResponseEntity.noContent().build();
  }

  private void block(CompanyUser member, Instant now, long seconds, int level) {
    member.lockFailedAttempts = 0;
    member.lockBlockedUntil = now.plusSeconds(seconds);
    member.lockoutLevel = level;
    member.updatedAt = now;
    members.save(member);
  }

  private long secondsUntil(Instant now, Instant blockedUntil) {
    return Math.max(1, java.time.Duration.between(now, blockedUntil).toSeconds() + 1);
  }
}
