# Liquid Glass

뒤에 있는 화면을 실제로 굴절시키는 유리 효과 웹 컴포넌트입니다. 의존성 없이 `<liquid-glass>` 태그 하나로 씁니다.

## 사용법

`liquid-glass.js`를 불러온 뒤 태그를 씁니다.

```html
<script src="liquid-glass.js"></script>

<liquid-glass refraction="48" bezel="26" chroma="0.08" style="--lg-radius: 999px">
  내용
</liquid-glass>
```

Next.js 같은 서버 렌더링 환경에서는 브라우저에서도 이 파일이 실행되도록 클라이언트 컴포넌트에서 불러오세요.

## 버튼과 메뉴에 쓰기

`<liquid-glass>`는 유리 배경 역할만 합니다. 안에 실제 버튼을 넣어서 쓰세요.

```html
<style>
  .glass-button { --lg-radius: 999px; width: fit-content; }
  .glass-menu {
    --lg-radius: 20px;
    --lg-tint: rgb(255 255 255 / 0.2);
    width: 200px;
    margin-top: 12px;
    padding: 8px;
  }
  .glass-button button, .glass-menu button {
    border: 0; background: none; color: inherit; font: inherit;
    padding: 12px 24px; border-radius: 14px; cursor: pointer;
  }
  .glass-menu button { display: block; width: 100%; text-align: start; }
</style>

<liquid-glass class="glass-button" refraction="20" bezel="12">
  <button id="open" type="button" aria-expanded="false" aria-controls="menu">메뉴</button>
</liquid-glass>

<liquid-glass class="glass-menu" id="menu" refraction="30" bezel="18" blur="4" hidden>
  <button type="button">프로필</button>
  <button type="button">설정</button>
  <button type="button">로그아웃</button>
</liquid-glass>

<script>
  const open = document.getElementById('open');
  const menu = document.getElementById('menu');
  open.addEventListener('click', () => {
    menu.hidden = !menu.hidden;
    open.setAttribute('aria-expanded', String(!menu.hidden));
  });
</script>
```

- 작은 요소에는 `refraction`과 `bezel`을 낮추고, 글자가 많은 메뉴에는 `blur`와 `--lg-tint`를 높이면 읽기 좋습니다.
- 유리 안에 유리를 넣으면 안쪽 유리가 페이지 배경을 비추지 못합니다. 메뉴는 유리 바 안이 아니라 바깥에 나란히 두세요.
- 배경이 밝고 글자도 밝다면 `--lg-tint`를 어두운 색으로 바꾸세요. 예: `rgb(10 18 44 / 0.55)`
- 화면 위에 붙는 메뉴 바와 펼침 메뉴, 바깥을 누르거나 Esc를 눌러 닫는 코드는 `index.html`의 "메뉴 바 만들기"에 있습니다.

## 속성

| 속성 | 설명 | 기본값 |
|---|---|---|
| `refraction` | 테두리에서 배경이 밀리는 최대 거리(px) | 40 |
| `bezel` | 굴절이 일어나는 가장자리 폭(px) | 24 |
| `chroma` | 빨강·초록·파랑이 갈라지는 정도 | 0.06 |
| `blur` | 굴절 전에 거는 블러 세기 | 1.5 |
| `saturate` | 비쳐 보이는 배경의 채도 배율 | 1.6 |

모양과 색은 CSS 변수 `--lg-radius`, `--lg-tint`, `--lg-rim`, `--lg-shadow`로 바꿉니다.

## 데모 실행

`index.html`을 브라우저로 열거나 로컬 서버를 띄웁니다.

```sh
python -m http.server 5179
```

그다음 `http://localhost:5179`를 엽니다.

## 브라우저 지원

굴절은 Chrome·Edge 같은 Chromium 브라우저에서 동작합니다. Safari와 Firefox에서는 블러 유리로 대체하도록 만들었지만, 아직 실제 기기에서 확인하지는 않았습니다.

## 알려진 한계

- 큰 요소의 크기를 애니메이션으로 바꾸면 느려질 수 있습니다.
- 크기 변화 없이 CSS로 모서리 둥글기만 바꿨다면 `element.refresh()`를 불러야 합니다.
- 다른 컴포넌트의 Shadow DOM 안에서는 동작하지 않습니다.

## 라이선스

[MIT](LICENSE)
