package za.co.invoicezen.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import za.co.invoicezen.common.RateLimitException;

class ProfileLockControllerTest {
  @Test
  void usesThirtySecondThenTenMinuteLockouts() {
    var current = mock(CurrentUser.class);
    var members = mock(CompanyUserRepository.class);
    var member = new CompanyUser();
    member.lockPasswordHash = new BCryptPasswordEncoder(12).encode("1234");
    member.workspaceLocked = true;
    when(current.get()).thenReturn(member);
    var controller = new ProfileLockController(current, members);

    for (int attempt = 1; attempt < 5; attempt++) {
      assertThatThrownBy(() -> controller.verify(new ProfileLockController.PinRequest("9999")))
          .isInstanceOf(IllegalArgumentException.class)
          .hasMessage("Lock PIN is incorrect");
    }
    assertThatThrownBy(() -> controller.verify(new ProfileLockController.PinRequest("9999")))
        .isInstanceOfSatisfying(RateLimitException.class,
            exception -> assertThat(exception.retryAfterSeconds()).isEqualTo(30));

    member.lockBlockedUntil = Instant.now().minusSeconds(1);
    assertThatThrownBy(() -> controller.verify(new ProfileLockController.PinRequest("9999")))
        .isInstanceOfSatisfying(RateLimitException.class,
            exception -> assertThat(exception.retryAfterSeconds()).isEqualTo(600));
    verify(members, org.mockito.Mockito.atLeast(6)).save(member);
  }
}
