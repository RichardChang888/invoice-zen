package za.co.invoicezen.invoice;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
public record InvoiceRequest(
    Long version,
    @NotNull Long clientId,
    LocalDate issueDate,
    @NotNull LocalDate dueDate,
    @Pattern(regexp = "[A-Z]{3}") String currency,
    @DecimalMin("0") @DecimalMax("100") BigDecimal taxRate,
    @DecimalMin("0") BigDecimal discount,
    String notes,
    String paymentTerms,
    String templateKey,
    @NotEmpty List<@Valid Item> items) {

  public record Item(
      @NotBlank String description,
      @NotNull @DecimalMin("1") @Digits(integer = 12, fraction = 0) BigDecimal quantity,
      @NotNull @DecimalMin("0") BigDecimal unitPrice) {}
}
