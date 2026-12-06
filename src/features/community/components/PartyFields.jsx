import React from "react";

export default function PartyFields({ model, onChange, editing }) {
  const fields = [
    ["serviceName", "구독 서비스", "text", undefined, undefined, true],
    ["currentMembers", "현재 인원", "number", 1, model.maxMembers, true],
    ["maxMembers", "모집 인원", "number", 2, 10, true],
    ["pricePerMember", "1인당 월 분담금", "number", 0, 10000000, true],
    ["totalPrice", "전체 월 요금", "number", 0, 10000000],
    ["settlementDay", "매월 정산일", "number", 1, 31],
  ];
  return (
    <>
      {fields.map(([key, label, type, min, max, required]) => (
        <label key={key}>
          {label}
          <input
            type={type}
            min={min}
            max={max}
            required={required}
            value={model[key] ?? ""}
            onChange={(e) => onChange({ ...model, [key]: e.target.value })}
          />
        </label>
      ))}
      {editing && (
        <label>
          모집 상태
          <select
            value={model.recruitStatus ?? "RECRUITING"}
            onChange={(e) => onChange({ ...model, recruitStatus: e.target.value })}
          >
            <option value="RECRUITING">모집 중</option>
            <option value="CLOSED">모집 완료</option>
          </select>
        </label>
      )}
    </>
  );
}
