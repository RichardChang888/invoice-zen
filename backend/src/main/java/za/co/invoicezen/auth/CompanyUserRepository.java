package za.co.invoicezen.auth;

import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CompanyUserRepository extends JpaRepository<CompanyUser, UUID> {
  Optional<CompanyUser> findByUserIdAndCompany(UUID userId, Company company);
  List<CompanyUser> findAllByCompanyOrderByCreatedAtAsc(Company company);
  long countByCompany(Company company);
  long countByCompanyAndRoleAndActiveTrue(Company company, String role);
}
