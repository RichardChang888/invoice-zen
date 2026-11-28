package za.co.invoicezen.client;
import java.util.*;import za.co.invoicezen.auth.Company;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.repository.Query;
public interface ClientRepository extends JpaRepository<Client,Long> {
  List<Client> findAllByCompanyAndArchivedAtIsNullOrderByNameAsc(Company company);
  Optional<Client> findByIdAndCompanyAndArchivedAtIsNull(Long id,Company company);
  boolean existsByIdAndCompanyAndArchivedAtIsNull(Long id,Company company);
  long countByCompanyAndArchivedAtIsNull(Company company);
  @Query("""
      select client from Client client where client.company = :company and client.archivedAt is null
      and (:query = '' or lower(client.name) like lower(concat('%', :query, '%'))
        or lower(coalesce(client.companyName, '')) like lower(concat('%', :query, '%'))
        or lower(coalesce(client.email, '')) like lower(concat('%', :query, '%')))
      """)
  Page<Client> searchActive(Company company,String query,Pageable pageable);
}
