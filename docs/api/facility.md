# 시설 API

기본 주소: `http://localhost:3000/api`. 응답 형식·상태 코드 등 공통 규칙은 [커뮤니티 API](community.md#공통-규칙)와 같습니다. 시설 API는 모두 **공개**(비회원 가능)입니다.

지역·종목 선택지는 기초 데이터 API(`/regions/sido`, `/regions/sido/:sidoCode/sigungu`, `/exercises`)를 씁니다.

| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| GET | `/facilities` | 시설 검색 (20개씩) |
| GET | `/facilities/stats` | 홈 화면용 집계 `{ total, bySido: [{ sidoCode, sidoName, count }], bySport: [{ exerciseId, exerciseName, count }], noSport }`. 종목별은 시설 수가 많은 순. `noSport`는 종목을 특정할 수 없는 시설 수(홈의 '기타') |
| GET | `/facilities/:facilityId` | 시설 상세 + 예약 안내 |

## 시설 검색 `GET /facilities`

모든 조건은 선택이며 함께 쓰면 AND로 묶입니다.

| 쿼리 | 값 | 설명 |
| --- | --- | --- |
| `sidoCode` | 시도 코드 | 시/도 |
| `sigunguCode` | 시군구 코드 | 시/군/구. 있으면 `sidoCode`보다 우선 |
| `exerciseId` | 종목 번호 또는 `none` | 그 종목을 운영하는 시설. `none`이면 종목을 특정할 수 없는 시설(체육관·다목적경기장 등) |
| `q` | 1~50자 | 시설 이름 일부 |
| `paid` | `free` \| `paid` | 유료 사용 여부 |
| `online` | `true` | 인터넷 예약이 가능한 시설만 (기준은 아래 "예약 안내") |
| `openDay` | `1`~`7`(월~일), `8`(공휴일) | 그 날이 휴관일이 **아닌** 시설 |
| | `everyday` | 정기 휴관일이 없는 시설 |
| `hoursType` | `weekday`(기본) \| `weekend` | `from`·`to`를 평일/주말 운영시간 중 어디에 적용할지 |
| `from` | `HH:MM` (00:00~23:59) | 이 시각에 운영 중인 시설 (`시작 ≤ from < 종료`) |
| `to` | `HH:MM` (00:01~24:00) | 이 시각까지 운영하는 시설 (`시작 < to ≤ 종료`). `from`과 같이 쓰면 그 시간대 전체를 운영하는 시설 |
| `page` | 1부터 | 페이지 |

예: 경기도의 유료 테니스장 중 월요일에 쉬지 않고, 주말 20시에도 운영하는 곳

```
GET /facilities?sidoCode=41&exerciseId=7&paid=paid&openDay=1&hoursType=weekend&from=20:00
```

응답 `data`:

```json
{
  "items": [
    {
      "facilityId": 958,
      "facilityName": "백석생활체육시설 테니스장",
      "sidoName": "경기도",
      "sigunguName": "고양시 일산동구",
      "roadAddress": "경기도 고양시 일산동구 경의로 84",
      "isPaid": true,
      "minFee": 6600,
      "maxFee": 11440,
      "weekdayStartTime": "06:00:00",
      "weekdayEndTime": "22:00:00",
      "weekendStartTime": "06:00:00",
      "weekendEndTime": "22:00:00",
      "sports": ["테니스"],
      "closedDays": [],
      "onlineReservation": true
    }
  ],
  "page": 1,
  "pageSize": 20,
  "total": 50,
  "totalPages": 3
}
```

정렬은 시도 → 시군구 → 시설 이름 순입니다.

## 시설 상세 `GET /facilities/:facilityId`

```json
{
  "facilityId": 20,
  "facilityName": "강남구민체육관",
  "phone": "02-2176-0871",
  "imageUrl": null,
  "area": 636,
  "capacity": 30,
  "homepageUrl": null,
  "reservationUrl": null,
  "amenities": "이동식 농구대 2대, 배드민턴 네트 5개",
  "closedDayNote": "법정 공휴일",
  "roadAddress": "서울특별시 강남구 개포로28길 47",
  "latitude": 37.4771159, "longitude": 127.051886,
  "sigunguCode": 11680, "sigunguName": "강남구",
  "sidoCode": 11, "sidoName": "서울특별시",
  "isPaid": true,
  "baseUsageMin": 60,
  "minFee": 50000, "maxFee": 50000,
  "overtimeUnitMin": 60, "overtimeFee": 50000,
  "weekdayStartTime": "06:00:00", "weekdayEndTime": "22:00:00",
  "weekendStartTime": "06:00:00", "weekendEndTime": "18:00:00",
  "sports": [],
  "applyMethods": ["방문", "전화"],
  "closedDays": [8],
  "reservation": {
    "online": false,
    "url": null,
    "guide": "방문·전화로 신청하세요. 문의 전화: 02-2176-0871"
  }
}
```

없는 시설이면 404 `시설을 찾을 수 없습니다.`

## 값의 뜻

| 필드 | 설명 |
| --- | --- |
| 시각 (`...Time`) | `"HH:MM:SS"`. 자정까지 운영하면 종료가 `"24:00:00"`. 정보가 없으면 `null` |
| `closedDays` | 매주 쉬는 요일. 1=월 … 7=일, 8=공휴일. 빈 배열이면 정기 휴관일 없음 (명절·격주 휴관은 정제 시 저장하지 않음, `closedDayNote` 참고) |
| `closedDayNote` | 원본 휴관일 표기 그대로(최대 100자). 명절·격주 휴관도 들어 있음. 표시용이며 검색에는 쓰지 않음. 원문이 없거나 ETL을 다시 돌리기 전 DB면 `null` |
| `isPaid`, `minFee`, `maxFee` | 무료: `false, 0, null` / 유료·요금 공개: `true, 최저, 최고` / 유료·요금 미공개: `true, null, null` |
| `baseUsageMin`, `overtimeUnitMin` | 분 단위 |
| `applyMethods` | `인터넷`, `방문`, `전화`, `팩스`, `이메일`, `우편`, `공문`, `자유이용` 중 0개 이상 |
| `imageUrl` | 대부분 이미지가 아닌 시설 소개 웹페이지 주소. 링크로 사용 |
| `latitude`, `longitude` | 좌표 오류로 비운 시설은 `null` |

### 예약 안내 (`reservation`)

| 조건 | `online` | `url` | `guide` 예 |
| --- | --- | --- | --- |
| 예약 URL이 있거나, 신청방법에 인터넷이 있고 홈페이지가 있음 | `true` | 예약 URL, 없으면 홈페이지 | 공식 예약 사이트에서 인터넷으로 예약할 수 있습니다. |
| 인터넷 신청이지만 사이트 주소 없음 | `false` | `null` | 인터넷으로 신청할 수 있지만 예약 사이트 정보가 없습니다. 방문·전화로 신청하세요. |
| 방문·전화 등 | `false` | `null` | 방문·전화로 신청하세요. 문의 전화: 02-… |
| 자유이용 | `false` | `null` | 예약 없이 자유롭게 이용할 수 있습니다. |
| 신청방법 정보 없음 | `false` | `null` | 신청 방법 정보가 없습니다. 관리 기관에 문의하세요. |

목록의 `onlineReservation`도 같은 기준입니다.
