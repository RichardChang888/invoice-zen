package za.co.invoicezen.common;

public class RateLimitException extends RuntimeException {
  private final long retryAfterSeconds;

  public RateLimitException(long retryAfterSeconds) {
    super("Too many incorrect attempts. Try again in " + friendlyDuration(retryAfterSeconds) + ".");
    this.retryAfterSeconds = retryAfterSeconds;
  }

  public long retryAfterSeconds() {
    return retryAfterSeconds;
  }

  private static String friendlyDuration(long seconds) {
    if (seconds >= 60 && seconds % 60 == 0) {
      long minutes = seconds / 60;
      return minutes + (minutes == 1 ? " minute" : " minutes");
    }
    return seconds + (seconds == 1 ? " second" : " seconds");
  }
}
