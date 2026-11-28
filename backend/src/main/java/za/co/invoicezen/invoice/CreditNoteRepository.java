package za.co.invoicezen.invoice;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import za.co.invoicezen.auth.Company;

public interface CreditNoteRepository extends JpaRepository<CreditNote,Long> {
  Optional<CreditNote> findTopByCompanyOrderByIdDesc(Company company);
}
