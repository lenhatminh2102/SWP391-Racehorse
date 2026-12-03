package com.rtms.repository;

import com.rtms.entity.Horse;
import com.rtms.entity.Stall;
import com.rtms.entity.enums.LifeStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface HorseRepository extends JpaRepository<Horse, Long> {
    boolean existsByMicrochipId(String microchipId);

    boolean existsByMicrochipIdAndIdNot(String microchipId, Long id);

    boolean existsByStall(Stall stall);

    Optional<Horse> findFirstByExternalTrueAndRegistrationNoIgnoreCase(String registrationNo);

    /** Ngựa có ô chuồng theo trạng thái vòng đời (Flow 04: sinh việc chăm sóc hằng ngày). */
    @Query("""
            select h from Horse h join fetch h.stall s join fetch s.area left join fetch s.groom
            where h.lifeStatus = :status order by h.id""")
    List<Horse> findInStallsByLifeStatus(@Param("status") LifeStatus status);
}
