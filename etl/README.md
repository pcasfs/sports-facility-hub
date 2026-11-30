# Python ETL 개발 환경

공공데이터의 원본 엑셀을 추출·정제하기 위한 작업 공간입니다.

## 시설 ETL

`src/facility_etl.py`는 공공시설 개방정보 엑셀에서 운동시설만 골라 정제하고, 시설 테이블에 넣을 SQL을 만듭니다. 정제 규칙과 DB 적재 방법은 [`docs/facility_dev.md`](../docs/facility_dev.md)에 있습니다.

입력 파일 두 개를 `data/raw/`에 둡니다(Git 제외).

| 파일 | 출처 |
| --- | --- |
| `공공시설개방정보_시설설비정리.xlsx` | 팀 공유 폴더 (공공데이터포털 전국공공시설개방정보를 시설·설비 컬럼으로 정리한 파일) |
| `HangJeongDong_ver20261001.geojson` | [vuski/admdongkor](https://github.com/vuski/admdongkor) `ver20261001` 폴더. 2026-10-01 기준 행정동 경계. 시군구 코드표와 좌표 → 시군구 판정에 사용 |

```powershell
./etl/.venv/Scripts/python.exe -m pip install -r etl/requirements.txt
./etl/.venv/Scripts/python.exe etl/src/facility_etl.py
```

결과는 `data/processed/`에 `facility_seed.sql`(적재용), `facility_clean.csv`(검토용, 엑셀에서 열림), `facility_etl_report.md`(단계별 건수와 버린 값 예시)로 저장됩니다. 이 중 `facility_seed.sql`만 Git에 커밋하므로, 정제 규칙을 바꿔 다시 만들었다면 함께 커밋합니다.

## 환경 구성

Python 3.13을 권장합니다. 아래 명령어는 프로젝트 루트의 Windows PowerShell에서 실행합니다.

```powershell
python -m venv etl/.venv
./etl/.venv/Scripts/python.exe -m pip install -r etl/requirements.txt
./etl/.venv/Scripts/python.exe etl/src/main.py
```

가상환경의 Python을 직접 호출하므로 PowerShell 실행 정책을 변경할 필요가 없습니다. 선택적으로 현재 터미널에서만 활성화할 수 있습니다.

```powershell
./etl/.venv/Scripts/Activate.ps1
python etl/src/main.py
deactivate
```

활성화가 실행 정책으로 차단되면 첫 번째 방법을 사용하세요. macOS/Linux에서는 `etl/.venv/bin/python`으로 바꾸어 실행합니다.

- `src/`: 추출·변환·검증 코드 (`facility_etl.py` 진입점, `facility_rules.py` 값 변환 규칙, `regions.py` 시도·시군구 판정)
- `requirements.txt`: `openpyxl`(엑셀 읽기)
- `../data/raw/`: 원본 엑셀 등, 원본을 수정하지 않고 보관
- `../data/processed/`: 정제 결과 CSV 등

가상환경과 두 데이터 폴더의 실제 파일은 Git에서 제외됩니다. 대용량 파일을 다른 소스 폴더에 저장하지 마세요. 파일 공유 위치와 데이터 출처·다운로드 날짜·이용 조건은 팀 문서에 기록합니다.

시설 데이터의 컬럼 매핑과 결측값·중복·지역명·종목명 처리 규칙은 [`docs/facility_dev.md`](../docs/facility_dev.md)에 정리했습니다. 규칙을 바꾸면 ETL을 다시 실행해 `facility_seed.sql`을 새로 만들고 DB에 다시 적재합니다.
