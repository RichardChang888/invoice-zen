package za.co.invoicezen.auth;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.*;
import org.springframework.web.multipart.MultipartFile;
import java.io.IOException;

@RestController
@RequestMapping("/api/profile")
public class ProfileController {
  private final CurrentUser current;
  private final UserHubClient hub;

  public ProfileController(CurrentUser current, UserHubClient hub) {
    this.current = current;
    this.hub = hub;
  }

  public record UpdateRequest(
      @NotBlank @Size(max = 120) String fullName,
      @NotBlank @Email @Size(max = 180) String email,
      @Size(max = 40) String phone) {}

  @PutMapping
  public AuthController.UserView update(@Valid @RequestBody UpdateRequest request) {
    var membership = current.get();
    var profile = hub.updateProfile(membership.userId, request.fullName(), request.email(), request.phone());
    return AuthController.UserView.from(membership, profile);
  }

  @GetMapping("/photo")
  public ResponseEntity<byte[]> photo() {
    return ResponseEntity.ok().contentType(MediaType.IMAGE_PNG).cacheControl(CacheControl.noCache()).body(hub.profilePhoto(current.get().userId));
  }

  @PutMapping(value = "/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
  public ResponseEntity<Void> photo(@RequestPart("file") MultipartFile file) throws IOException {
    if (file.isEmpty()) throw new IllegalArgumentException("Choose an image to upload");
    if (file.getSize() > 2_000_000) throw new IllegalArgumentException("Profile photo must be smaller than 2 MB");
    var type = file.getContentType();
    if (type == null || !java.util.Set.of("image/png", "image/jpeg", "image/webp").contains(type)) throw new IllegalArgumentException("Profile photo must be PNG, JPEG, or WebP");
    hub.updateProfilePhoto(current.get().userId, file.getBytes(), type);
    return ResponseEntity.noContent().build();
  }

  @DeleteMapping("/photo")
  public ResponseEntity<Void> removePhoto() {
    hub.removeProfilePhoto(current.get().userId);
    return ResponseEntity.noContent().build();
  }
}
