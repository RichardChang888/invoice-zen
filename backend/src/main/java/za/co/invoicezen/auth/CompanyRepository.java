package za.co.invoicezen.auth;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import jakarta.persistence.LockModeType;
import java.util.Optional;
public interface CompanyRepository extends JpaRepository<Company,Long>{
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select company from Company company where company.id = :id")
  Optional<Company> findLockedById(Long id);
}
