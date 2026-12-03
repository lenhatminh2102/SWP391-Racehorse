package com.rtms.service;

import com.rtms.dto.response.StallResponse;
import com.rtms.entity.StableArea;
import com.rtms.entity.Stall;
import com.rtms.entity.User;
import com.rtms.exception.ApiException;
import com.rtms.repository.HorseRepository;
import com.rtms.repository.StableAreaRepository;
import com.rtms.repository.StallRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class StallService {

    private final StallRepository stallRepository;
    private final HorseRepository horseRepository;
    private final StableAreaRepository stableAreaRepository;

    @Transactional(readOnly = true)
    public List<StallResponse> available() {
        return stallRepository.findAvailable().stream().map(StallResponse::from).toList();
    }

    /** Lấy ô chuồng còn trống để xếp ngựa (BR-11: mỗi ô tối đa một ngựa). */
    @Transactional(readOnly = true)
    public Stall getFreeStall(Integer id) {
        Stall stall = stallRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy ô chuồng."));
        if (!stall.isActive() || stall.getArea().isMedicineStore()) {
            throw ApiException.badRequest("Ô chuồng " + stall.getCode() + " không dùng để nuôi ngựa.");
        }
        if (horseRepository.existsByStall(stall)) {
            throw ApiException.conflict("Ô chuồng " + stall.getCode() + " đã có ngựa.");
        }
        return stall;
    }

    /** Khu chuồng theo id (Flow 04: kho theo khu). */
    @Transactional(readOnly = true)
    public StableArea getArea(Integer areaId) {
        return stableAreaRepository.findById(areaId)
                .orElseThrow(() -> ApiException.badRequest("Khu chuồng không tồn tại."));
    }

    /** Kho thuốc (BR-44). */
    @Transactional(readOnly = true)
    public StableArea getMedicineStore() {
        return stableAreaRepository.findFirstByMedicineStoreTrue()
                .orElseThrow(() -> ApiException.badRequest("Chưa khai báo kho thuốc."));
    }

    /** Các khu có ô chuồng do Groom phụ trách (Flow 04). */
    @Transactional(readOnly = true)
    public List<Integer> areaIdsOfGroom(Long groomId) {
        return stallRepository.findAreaIdsByGroom(groomId);
    }

    /** Groom đang phụ trách ô chuồng trong khu (Flow 04). */
    @Transactional(readOnly = true)
    public List<User> groomsOfArea(Integer areaId) {
        return stallRepository.findGroomsByArea(areaId);
    }
}
