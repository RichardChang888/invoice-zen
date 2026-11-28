package za.co.invoicezen.invoice;

import jakarta.persistence.LockModeType;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import za.co.invoicezen.auth.Company;

public interface InvoiceRepository extends JpaRepository<Invoice, Long>, JpaSpecificationExecutor<Invoice> {
  Optional<Invoice> findByIdAndCompany(Long id, Company company);

  Optional<Invoice> findTopByCompanyOrderByIdDesc(Company company);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select invoice from Invoice invoice where invoice.id=:id and invoice.company=:company")
  Optional<Invoice> findLockedByIdAndCompany(Long id, Company company);

  interface CurrencyTotals {
    String getCurrency();
    long getInvoiceCount();
    BigDecimal getOutstanding();
    BigDecimal getPaid();
    BigDecimal getCredited();
    long getOverdueCount();
  }

  @Query(value="""
    select currency,
      count(*) as "invoiceCount",
      coalesce(sum(case when status in ('SENT','PARTIALLY_PAID') then balance_due else 0 end),0) as outstanding,
      coalesce(sum(amount_paid),0) as paid,
      coalesce(sum(credited_amount),0) as credited,
      count(*) filter (where status in ('SENT','PARTIALLY_PAID') and due_date < :today) as "overdueCount"
    from invoices where company_id=:companyId group by currency order by currency
    """, nativeQuery = true)
  List<CurrencyTotals> summarizeByCurrency(Long companyId, LocalDate today);

  long countByCompany(Company company);
}
