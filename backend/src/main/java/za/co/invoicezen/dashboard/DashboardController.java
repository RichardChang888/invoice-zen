package za.co.invoicezen.dashboard;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import za.co.invoicezen.auth.CurrentUser;
import za.co.invoicezen.client.ClientRepository;
import za.co.invoicezen.invoice.InvoiceRepository;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {
  private final InvoiceRepository invoices;
  private final ClientRepository clients;
  private final CurrentUser current;

  public DashboardController(
      InvoiceRepository invoices, ClientRepository clients, CurrentUser current) {
    this.invoices = invoices;
    this.clients = clients;
    this.current = current;
  }

  public record CurrencySummary(
      String currency,
      long invoiceCount,
      BigDecimal outstanding,
      BigDecimal paid,
      BigDecimal credited,
      long overdueCount) {}

  public record Summary(
      long invoiceCount,
      long clientCount,
      long overdueCount,
      List<CurrencySummary> currencies) {}

  @GetMapping
  public Summary summary() {
    var company = current.company();
    var today = LocalDate.now(ZoneId.of(company.timezone));
    var currencies = invoices.summarizeByCurrency(company.id, today).stream()
        .map(row -> new CurrencySummary(
            row.getCurrency(), row.getInvoiceCount(), row.getOutstanding(), row.getPaid(),
            row.getCredited(), row.getOverdueCount()))
        .toList();

    return new Summary(
        invoices.countByCompany(company),
        clients.countByCompanyAndArchivedAtIsNull(company),
        currencies.stream().mapToLong(CurrencySummary::overdueCount).sum(),
        currencies);
  }
}
