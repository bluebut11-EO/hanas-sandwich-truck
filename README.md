# Hana's Sandwich Truck

하나의 샌드위치 트럭 — 영어로 들어오는 주문을 읽고 버거·샌드위치를 만들어 파는 타이쿤 게임. 미국 2·3학년 수학·과학·영어 문제, 배달, 트럭 꾸미기, 부모님 리포트.

## 바로 해 보기

- **파일로 열기:** `www/index.html` 을 브라우저로 엽니다.
- **Linux Mint에 설치:** 이 폴더에서 실행하면 메뉴 > 게임에 아이콘이 생깁니다.

  ```bash
  sudo apt install chromium   # 주소창 없는 앱 창으로 열기 (선택)
  bash install-linux.sh       # 지울 때: bash uninstall-linux.sh
  ```

- **휴대폰에서 같은 와이파이로 테스트:** `python3 -m http.server 8000 -d www` 후 휴대폰에서 `http://<PC IP>:8000`

## GitHub에 올리기 (Linux Mint)

```bash
sudo apt install git gh
gh auth login -s workflow
cd hanas-sandwich-truck
git init -b main && git add . && git commit -m "Hana's Sandwich Truck 첫 버전"
gh repo create hanas-sandwich-truck --public --source=. --push
```

push 하면 자동으로 두 가지가 실행됩니다 (저장소 > Actions 탭에서 확인).

| 작업 | 결과 |
| --- | --- |
| 게임 공개 (`pages.yml`) | `https://<아이디>.github.io/hanas-sandwich-truck/` — 처음 한 번은 Settings > Pages > Source 를 **GitHub Actions** 로 바꾸고 Re-run |
| 안드로이드 테스트 앱 (`android-apk.yml`) | `https://github.com/<아이디>/hanas-sandwich-truck/releases/download/test-build/hanas-sandwich-truck.apk` |

## 앱으로 만들기 (Capacitor 8)

필요: Node.js 22+, Android Studio (안드로이드), Mac + Xcode (iOS)

```bash
npm install
npm run android:add     # android 폴더 생성
npm run sync            # 게임을 고칠 때마다
npm run android:open    # Android Studio에서 실행·서명·AAB 만들기
npm run ios:add && npm run ios:open   # Mac에서만
```

출시 전에 `capacitor.config.json` 의 `appId` 를 내 것으로 바꾸세요 (예: `com.eunsang.hanassandwichtruck`). 한 번 출시하면 바꿀 수 없어요.
게임 파일을 고친 뒤에는 `www/sw.js` 의 `VERSION` 을 올려야 설치한 사람에게 새 버전이 전달됩니다.

## 그림 (SpriteCook으로 새로 그림)

- 하나(창문 안 4가지 동작, 전신 3가지), 모카, 단골손님 12명, 재료 16가지(날것·익은 것), 음료 4가지, 주방 기구(그릴·토스터·음료 냉장고·접시·도마), 트럭, 동네 집과 가게, 계절 나무, 시장 가판대와 농부 아저씨를 그림으로 바꿨습니다. 파일은 `www/art/` 에 있고, 원본 그림판은 `art-src/spritecook/` 에 있습니다.
- 트럭은 왼쪽을 보고 달리고, 손님은 왼쪽에서 걸어와 트럭 창문(오른쪽)을 바라봅니다. 트럭 색 5가지는 같은 그림의 색만 바꾼 것이라 모양이 똑같습니다.
- 차양·알전구·간판 글씨·화분·명성 장식(깃발, 큰 햄버거, 메달, 왕관)은 그림 위에 코드로 그려서 꾸미기가 그대로 보입니다.
- 그림 파일이 아직 안 불러와졌으면 예전 코드 그림이 대신 나옵니다. 문제 속 그림(동전, 지폐, 시계, 과학 문제 그림)은 그대로 코드 그림입니다.
- 그림을 바꾸면 `www/sw.js` 의 `VERSION` 을 올려 주세요.

## 이번에 바뀐 것 (출시 준비)

- **언어**: 기본은 영어. 설정 → 언어에서 한국어를 고를 수 있고, 선택은 기기에 저장됩니다(기기 언어로 자동 전환하지 않음). 손님의 영어 주문과 문제는 언어와 상관없이 영어 그대로입니다.
- **음악**: 외부 음원 없이 코드(Web Audio)로 만든 곡입니다(`www/js/music.js`). 장면마다 곡이 다르고, 손님이 몰리면 빨라지고, 문제를 풀 때는 조용해집니다. 계절마다 멜로디 악기가 바뀝니다. 설정에서 음악/효과음 크기와 끄기를 따로 저장합니다. 앱이 뒤로 가면 소리가 멈춥니다.
- **이야기**: 요일·계절·날씨, 단골손님(매일 오는 소방관 Sam 등) 이야기 3편씩과 스티커, 오늘의 목표 3개, 유명해질수록 트럭이 꾸며지고 신문에 나옵니다. 거리에는 차와 사람이 지나갑니다.
- **글꼴**: `www/vendor/fonts`에 넣어서 인터넷 없이도 글꼴이 깨지지 않습니다. 파일을 바꾸면 `www/sw.js`의 `VERSION`을 올려 주세요.
- **안드로이드 뒤로가기**: 게임 중 누르면 일시정지(설정) 메뉴, 메뉴에서 한 번 더 누르면 앱이 닫힙니다.
- **이전 저장 데이터**: 그대로 이어서 할 수 있습니다(자동으로 새 형식으로 옮김).

### 구글 플레이 출시용 빌드 (GitHub Actions)

1. 처음 한 번: `./setup-release-key.sh` 를 실행해 서명 키를 만들고, 안내대로 GitHub 저장소 Secrets에 넣습니다. 키 파일과 비밀번호는 꼭 따로 보관하세요(잃어버리면 앱 업데이트를 못 합니다).
2. GitHub → Actions → **Play 스토어 출시용 AAB 만들기** → Run workflow. 끝나면 `.aab` 파일을 내려받아 Play Console에 올립니다.
- **2차**: 처음 실행할 때 게임 소개(건너뛰기 가능, 시작 화면의 "게임 소개"로 다시 보기)가 나오고, 계절은 경계 며칠 동안 나무 색·하늘·날씨·음악이 서서히 바뀌며 새 계절 첫날 알림 카드가 한 번 나옵니다.
