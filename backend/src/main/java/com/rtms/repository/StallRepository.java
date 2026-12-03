package com.rtms.repository;

import com.rtms.entity.Stall;
import com.rtms.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface StallRepository extends JpaRepository<Stall, Integer> {

    /** Ô chuồng đang hoạt động, chưa có ngựa nào ở. */
    @Query("""
            select s from Stall s join fetch s.area left join fetch s.groom
            where s.active = true and s.area.medicineStore = false
              and not exists (select h.id from Horse h where h.stall = s)
            order by s.area.name, s.code
            """)
    List<Stall> findAvailable();

    boolean existsByCode(String code);

    /** Các khu có ô chuồng do Groom phụ trách (Flow 04). */
    @Query("select distinct s.area.id from Stall s where s.groom.id = :groomId and s.active = true")
    List<Integer> findAreaIdsByGroom(@Param("groomId") Long groomId);

    /** Groom đang phụ trách ô chuồng trong một khu (Flow 04: báo tồn kho thấp). */
    @Query("select distinct s.groom from Stall s where s.area.id = :areaId and s.active = true and s.groom is not null")
    List<User> findGroomsByArea(@Param("areaId") Integer areaId);
}
