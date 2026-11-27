const photoInput = document.getElementById('photoInput');
const uploadBox = document.getElementById('uploadBox');
const uploadEmpty = document.getElementById('uploadEmpty');
const previewRow = document.getElementById('previewRow');
const storeNameInput = document.getElementById('storeName');
const introTextInput = document.getElementById('introText');
const moodSelect = document.getElementById('moodSelect');
const generateBtn = document.getElementById('generateBtn');
const statusBox = document.getElementById('statusBox');
const statusText = document.getElementById('statusText');
const resultBox = document.getElementById('resultBox');
const posterArea = document.getElementById('posterArea');
const reelsArea = document.getElementById('reelsArea');
const errorBox = document.getElementById('errorBox');
const mapSearchInput = document.getElementById('mapSearchInput');
const mapSearchBtn = document.getElementById('mapSearchBtn');
const mapResultInfo = document.getElementById('mapResultInfo');
const fetchBlogBtn = document.getElementById('fetchBlogBtn');
const blogCandidates = document.getElementById('blogCandidates');
const nearbyRecoArea = document.getElementById('nearbyRecoArea');
const webImageBtn = document.getElementById('webImageBtn');
const webImageArea = document.getElementById('webImageArea');
const illustComicBtn = document.getElementById('illustComicBtn');
const illustComicArea = document.getElementById('illustComicArea');

// 서버가 타임아웃/과부하로 죽으면 Render가 JSON 대신 자체 HTML 에러 페이지를 돌려줘서
// res.json()이 "Unexpected token '<'"로 깨지는 문제 — 미리 텍스트로 받아서 안전하게 파싱하고,
// 실패하면 사용자가 이해할 수 있는 한국어 에러 메시지로 바꿔서 던진다.
async function parseJsonSafe(res) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('서버가 잠시 바빠요. 몇 초 후 다시 시도해주세요.');
  }
}

// 블로그 후기/카테고리 기반으로 "일단 써볼 만한" 한 줄 소개를 만든다 — 사장님이 직접 타이핑하지
// 않아도 되도록, 매장을 고르면 바로 이 값이 소개글 칸에 채워진다(직접 수정은 언제든 가능).
function buildFallbackIntro(category) {
  const type = String(category || '').split('>').pop().trim();
  return type ? `${type} 전문, 정성으로 준비했습니다` : '정성으로 준비했습니다. 편하게 방문해주세요';
}

async function fetchBlogSuggestions(storeName) {
  if (!storeName) {
    blogCandidates.innerHTML = '<div class="blog-note">매장명을 먼저 입력해주세요.</div>';
    return;
  }

  fetchBlogBtn.disabled = true;
  blogCandidates.innerHTML = '<div class="blog-note">블로그 후기 찾는 중...</div>';

  try {
    const res = await fetch('/api/store-intro', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeName }),
    });
    const data = await parseJsonSafe(res);

    if (data.needsApiKey) {
      blogCandidates.innerHTML = `<div class="blog-note">${data.message}</div>`;
      if (!introTextInput.value.trim()) introTextInput.value = buildFallbackIntro(selectedStoreCategory);
      return;
    }
    if (!res.ok) throw new Error(data.error || '블로그 후기 가져오기 실패');

    const candidates = data.candidates || [];
    if (!candidates.length) {
      blogCandidates.innerHTML = `<div class="blog-note">${data.message || '관련 블로그 포스트를 찾지 못했어요. 직접 입력해주세요.'}</div>`;
      if (!introTextInput.value.trim()) introTextInput.value = buildFallbackIntro(selectedStoreCategory);
      return;
    }

    const combinedHtml = data.combined
      ? `<button type="button" class="blog-candidate blog-candidate-combined" data-combined="1">✨ 종합해서 자동으로: ${data.combined}</button>`
      : '';

    blogCandidates.innerHTML = combinedHtml + candidates
      .map((c, i) => `<button type="button" class="blog-candidate" data-idx="${i}">${i + 1}. ${c}</button>`)
      .join('') + '<div class="blog-note">일단 추천으로 채워뒀어요. 마음에 드는 걸 탭하면 바꿀 수 있고, 직접 수정도 가능해요.</div>';

    // 후보 중 가장 나은 것(종합본 우선)을 바로 채워서, 사장님이 손댈 필요 없이 "일단 써볼 수 있는" 상태로 만든다.
    if (!introTextInput.value.trim()) introTextInput.value = data.combined || candidates[0];

    if (data.combined) {
      blogCandidates.querySelector('.blog-candidate-combined').addEventListener('click', () => {
        introTextInput.value = data.combined;
      });
    }
    blogCandidates.querySelectorAll('.blog-candidate:not(.blog-candidate-combined)').forEach((btn) => {
      btn.addEventListener('click', () => {
        introTextInput.value = candidates[Number(btn.dataset.idx)];
      });
    });
  } catch (err) {
    blogCandidates.innerHTML = `<div class="blog-note">오류: ${err.message}</div>`;
  } finally {
    fetchBlogBtn.disabled = false;
  }
}

fetchBlogBtn.addEventListener('click', () => fetchBlogSuggestions(storeNameInput.value.trim()));

function escapeHtmlClient(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// "■ 섹션제목" 마커로 나뉜 블로그 원고 텍스트를 섹션별 카드 형태로 예쁘게 렌더링
function formatBlogBody(body) {
  const lines = String(body || '').split('\n');
  const sections = [];
  let current = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    const sectionMatch = line.match(/^■\s*(.+)$/);
    if (sectionMatch) {
      current = { title: sectionMatch[1], paragraphs: [] };
      sections.push(current);
    } else if (line) {
      if (!current) {
        current = { title: null, paragraphs: [] };
        sections.push(current);
      }
      current.paragraphs.push(line);
    }
  }

  return sections
    .map((s) => `
      <div class="blog-section">
        ${s.title ? `<div class="blog-section-title">${escapeHtmlClient(s.title)}</div>` : ''}
        ${s.paragraphs.map((p) => `<p class="blog-section-p">${escapeHtmlClient(p)}</p>`).join('')}
      </div>
    `)
    .join('');
}

const blogPostBtn = document.getElementById('blogPostBtn');
const blogPostArea = document.getElementById('blogPostArea');

blogPostBtn.addEventListener('click', async () => {
  const storeName = storeNameInput.value.trim();
  if (!storeName) {
    blogPostArea.innerHTML = '<div class="blog-note">매장명을 먼저 입력해주세요.</div>';
    return;
  }

  blogPostBtn.disabled = true;
  blogPostArea.innerHTML = '<div class="blog-note">블로그 원고 쓰는 중...</div>';

  try {
    const res = await fetch('/api/blog-post-draft', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeName,
        category: '소상공인',
        features: introTextInput.value.trim(),
        address: selectedStoreAddress,
      }),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok) throw new Error(data.error || '블로그 원고 생성 실패');

    blogPostArea.innerHTML = `
      <div class="blog-post-card">
        <h4>${escapeHtmlClient(data.title || '')}</h4>
        <div id="blogPostBody">${formatBlogBody(data.body || '')}</div>
        <button type="button" class="secondary-btn" id="copyBlogPostBtn">📋 전체 복사하기</button>
      </div>
    `;
    document.getElementById('copyBlogPostBtn').addEventListener('click', async (e) => {
      await navigator.clipboard.writeText(`${data.title || ''}\n\n${data.body || ''}`);
      e.target.textContent = '✅ 복사됨!';
      setTimeout(() => { e.target.textContent = '📋 전체 복사하기'; }, 1500);
    });
  } catch (err) {
    blogPostArea.innerHTML = `<div class="blog-note">오류: ${err.message}</div>`;
  } finally {
    blogPostBtn.disabled = false;
  }
});

let selectedFiles = [];

// "예:" 플레이스홀더를 실제 검색해서 잘 나오는 이름들 중 랜덤으로 골라서 채움
function applyRandomExamples(names) {
  if (!names || !names.length) return;
  const name = names[Math.floor(Math.random() * names.length)];
  mapSearchInput.placeholder = `예: ${name}`;
  storeNameInput.placeholder = `예: ${name}`;
  introTextInput.placeholder = `예: ${name}에서 자랑하는 대표메뉴·강점을 적어주세요`;
}

(async function applyDefaultExamples() {
  try {
    const res = await fetch('/verified-examples.json');
    if (!res.ok) return;
    applyRandomExamples(await res.json());
  } catch {
    // 검증 리스트가 아직 없으면 기존 하드코딩 placeholder 그대로 둠
  }
})();

// ===== 네이버 지도: 매장 위치 검색 =====
let naverMap = null;
let naverMarker = null;
let naverMapAuthFailed = false;

// 네이버 지도 API가 도메인 인증 실패 시 호출하는 전역 콜백
window.navermap_authFailure = function () {
  naverMapAuthFailed = true;
  mapResultInfo.textContent = '⚠️ 지도 키가 이 주소(도메인)에 아직 등록되지 않았어요. 매장명/한 줄 소개는 아래에서 직접 입력해주세요 — 지도 없이도 나머지 기능은 정상 작동해요.';
  const mapEl = document.getElementById('mapEl');
  if (mapEl) mapEl.style.display = 'none';
};

let userLocation = null; // {lat, lng} — 한 번 받아오면 캐시해서 재사용

// GPS/IP 위치를 끝내 못 잡으면 최종적으로 쓸 기본 위치 (강화군청 부근).
// TODO: 여러 지역 사장님이 쓰게 되면 매장별로 설정 가능하게 바꿔야 함 — 지금은 단일 매장 테스트용 기본값.
const FALLBACK_LOCATION = { lat: 37.7461, lng: 126.4868 };

function initNaverMap() {
  if (typeof naver === 'undefined' || !naver.maps) {
    mapResultInfo.textContent = '지도를 불러오지 못했어요. 매장명/한 줄 소개는 아래에서 직접 입력해주세요.';
    return;
  }
  try {
    naverMap = new naver.maps.Map('mapEl', {
      center: new naver.maps.LatLng(37.5665, 126.9780), // 서울 시청 기본값 (위치 권한 거부/실패 시)
      zoom: 14,
    });
    useMyLocation();
  } catch (err) {
    mapResultInfo.textContent = '지도를 불러오지 못했어요. 매장명/한 줄 소개는 아래에서 직접 입력해주세요.';
  }
}

// 내 위치를 한 번 받아오면 캐시해서 재사용 — "매장 위치 찾기"는 항상 이 위치를 기준으로 실행됨
function placeUserLocationMarker(lat, lng) {
  const point = new naver.maps.LatLng(lat, lng);
  naverMap.setCenter(point);
  naverMap.setZoom(16);
  new naver.maps.Marker({
    position: point,
    map: naverMap,
    icon: {
      content: '<div style="width:14px;height:14px;border-radius:50%;background:#3182f6;border:3px solid #fff;box-shadow:0 0 0 2px rgba(49,130,246,0.4);"></div>',
      anchor: new naver.maps.Point(7, 7),
    },
  });
}

// GPS를 끝내 못 잡으면(권한 거부/시간초과/네트워크 문제 등) IP 기반 위치는 통신사 게이트웨이 위치로
// 잘못 잡히는 경우가 많아(예: 강화도에 있어도 송파구로 나옴) 신뢰하지 않고, 바로 기본 위치로 대체한다.
function useFallbackLocation(reasonText) {
  userLocation = { ...FALLBACK_LOCATION };
  placeUserLocationMarker(userLocation.lat, userLocation.lng);
  mapResultInfo.textContent = `📍 ${reasonText} 기본 위치로 표시할게요. 정확한 매장 위치는 위 검색창에서 직접 찾아 선택해주세요.`;
  return userLocation;
}

function getUserLocation() {
  if (userLocation) return Promise.resolve(userLocation);

  // 위치 정보 API는 localhost 또는 https에서만 동작함 — IP주소(http://192.168.x.x)로 접속하면
  // 브라우저가 권한 요청 자체를 차단하므로, 왜 안 되는지 화면에 바로 알려준다.
  const isSecureContext = window.isSecureContext;
  if (!isSecureContext) {
    return Promise.resolve(useFallbackLocation('이 주소(http)는 보안 연결이 아니라서 위치 정보를 쓸 수 없어요.'));
  }
  if (!navigator.geolocation) {
    return Promise.resolve(useFallbackLocation('이 브라우저는 위치 정보를 지원하지 않아요.'));
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        userLocation = { lat: latitude, lng: longitude };
        placeUserLocationMarker(latitude, longitude);
        resolve(userLocation);
      },
      (err) => {
        const reasons = {
          1: '위치 권한이 거부됐어요.',
          2: '위치를 확인할 수 없어요 (GPS/네트워크 문제).',
          3: '위치 확인이 시간 초과됐어요.',
        };
        resolve(useFallbackLocation(reasons[err.code] || '위치 정보를 가져오지 못했어요.'));
      },
      { timeout: 20000, maximumAge: 60000 }, // 맥/데스크톱은 GPS가 없어 와이파이 기반 위치 계산이 느릴 수 있어 넉넉히 잡음
    );
  });
}

// 페이지 로드 시 자동으로 한 번 시도하고, "내 위치로 보기" 버튼으로 언제든 다시 시도 가능
async function useMyLocation() {
  const loc = await getUserLocation();
  if (loc) {
    fetchNearbyExamples(loc);
    showNearbyRecommendations(loc);
  }
}

const useMyLocationBtn = document.getElementById('useMyLocationBtn');
useMyLocationBtn.addEventListener('click', () => {
  userLocation = null; // 버튼 누르면 캐시된 실패 상태 무시하고 무조건 다시 요청
  mapResultInfo.textContent = '내 위치 확인 중...';
  useMyLocation();
});

// 카카오(신청 필요)와 오버패스(무료, 키 불필요) 둘 다 호출해서 합치고 중복 제거 —
// 한쪽이 실패하거나 키가 없어도 나머지 결과로 예시를 채움
async function fetchNearbyExamples(loc) {
  try {
    const [kakaoRes, osmRes] = await Promise.allSettled([
      fetch(`/api/kakao-nearby?lat=${loc.lat}&lng=${loc.lng}`).then((r) => r.json()),
      fetch(`/api/nearby-places?lat=${loc.lat}&lng=${loc.lng}`).then((r) => r.json()),
    ]);

    const names = new Set();
    if (kakaoRes.status === 'fulfilled' && !kakaoRes.value.needsApiKey) {
      (kakaoRes.value.places || []).forEach((p) => names.add(p.name));
    }
    if (osmRes.status === 'fulfilled') {
      (osmRes.value.places || []).forEach((p) => names.add(p.name));
    }

    if (names.size) applyRandomExamples([...names]);
  } catch {
    // 주변 가게 검색 실패 시 기존 예시 그대로 유지
  }
}

// 첫 화면에 내 주변 추천 10곳을 바로 보여줌 — sort=accuracy(관련도순)를 "유명한 순"의 근사치로 사용
// (카카오/네이버 무료 API엔 실제 리뷰수·평점 기반 인기 정렬이 없음)
async function showNearbyRecommendations(loc) {
  try {
    const res = await fetch(`/api/kakao-nearby?lat=${loc.lat}&lng=${loc.lng}&sort=accuracy`);
    const data = await parseJsonSafe(res);
    if (data.needsApiKey) return;

    const topN = (data.places || []).slice(0, 10);
    if (!topN.length) return;

    nearbyRecoArea.innerHTML =
      '<div class="nearby-reco-title">📍 내 주변 추천</div>' +
      topN
        .map((p, i) => `
          <button type="button" class="nearby-reco-card" data-idx="${i}">
            <span class="nearby-reco-rank">${i + 1}</span>
            <span class="nearby-reco-body"><b>${p.name}</b><span class="nearby-reco-meta">${p.category || ''} · ${p.address || ''}</span></span>
          </button>
        `)
        .join('');

    nearbyRecoArea.querySelectorAll('.nearby-reco-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = topN[Number(btn.dataset.idx)];
        fillStoreInfo(p.address, p.name, p.category);
        placeMarker(p.lat, p.lng);
        userLocation = { lat: p.lat, lng: p.lng };
        fetchBlogSuggestions(p.name);
        searchRealImages(p.name, p.address, p.category);
      });
    });
  } catch {
    // 추천 목록을 못 가져와도 검색 기능엔 지장 없음
  }
}

function placeMarker(lat, lng) {
  const point = new naver.maps.LatLng(lat, lng);
  naverMap.setCenter(point);
  naverMap.setZoom(17);
  if (naverMarker) naverMarker.setMap(null);
  naverMarker = new naver.maps.Marker({ position: point, map: naverMap });
}

let selectedStoreAddress = '';
let selectedStoreCategory = '';

function fillStoreInfo(address, storeName, extra) {
  mapResultInfo.textContent = `📍 ${address}${extra ? ` · ${extra}` : ''}`;
  if (storeName) storeNameInput.value = storeName;
  selectedStoreAddress = address || '';
  selectedStoreCategory = extra || '';
}

function geocodeAddress(address) {
  return new Promise((resolve) => {
    naver.maps.Service.geocode({ query: address }, (status, response) => {
      const result = status === naver.maps.Service.Status.OK && response.v2.addresses[0];
      resolve(result ? { lat: parseFloat(result.y), lng: parseFloat(result.x) } : null);
    });
  });
}

// 네이버처럼 후보를 리스트로 보여주고, 클릭하면 지도+매장정보가 채워지는 방식
function renderResultList(candidates) {
  if (!candidates.length) {
    mapResultInfo.innerHTML = '검색 결과가 없어요. 주소나 매장명을 다시 확인해주세요.';
    return;
  }
  mapResultInfo.innerHTML = candidates
    .map((c, i) => `<button type="button" class="blog-candidate map-candidate" data-idx="${i}">${c.name ? `<b>${c.name}</b><br>` : ''}${c.address}${c.category ? ` · ${c.category}` : ''}</button>`)
    .join('');

  mapResultInfo.querySelectorAll('.map-candidate').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const c = candidates[Number(btn.dataset.idx)];
      // 매장명/주소는 지도 핀 좌표 확보 여부와 무관하게 항상 먼저 채운다 —
      // 좌표를 못 찾아도(지오코딩 실패) 매장 정보 입력까지 막히면 안 됨
      fillStoreInfo(c.address, c.name, c.category);

      // 매장을 고르면 블로그 후기 기반 소개글도 자동으로 같이 가져옴
      if (c.name) {
        fetchBlogSuggestions(c.name);
        searchRealImages(c.name, c.address, c.category);
      }

      const point = c.lat != null ? c : await geocodeAddress(c.address);
      if (point) {
        placeMarker(point.lat, point.lng);
        // 실제 매장을 골랐으면 그 위치가 GPS/IP 추정보다 훨씬 정확함 — "내 위치"를 이걸로 덮어써서
        // 이후 주변 추천 등이 엉뚱한 IP 기반 위치(예: 송파구)로 안 돌아가게 함
        userLocation = { lat: point.lat, lng: point.lng };
        fetchNearbyExamples(userLocation);
        showNearbyRecommendations(userLocation);
      }
    });
  });
}

async function searchViaOsmFallback(query) {
  try {
    const res = await fetch(`/api/place-search?query=${encodeURIComponent(query)}`);
    const data = await parseJsonSafe(res);
    const fallbackName = query.replace(/\s*(로|길|동|읍|면|시|군|구)\s.*$/, '').trim() || query;
    const candidates = (data.places || []).map((p) => ({
      name: fallbackName, address: p.address, lat: p.lat, lng: p.lng,
    }));
    renderResultList(candidates);
  } catch (err) {
    mapResultInfo.textContent = '검색 중 오류가 발생했어요. 매장명은 직접 입력해주세요.';
  }
}

function geocodeQueryAllCandidates(query) {
  return new Promise((resolve) => {
    naver.maps.Service.geocode({ query }, (status, response) => {
      const addresses = status === naver.maps.Service.Status.OK ? (response.v2.addresses || []) : [];
      const fallbackName = query.replace(/\s*(로|길|동|읍|면|시|군|구)\s.*$/, '').trim() || query;
      resolve(addresses.map((a) => ({
        name: fallbackName,
        address: a.roadAddress || a.jibunAddress || query,
        lat: parseFloat(a.y),
        lng: parseFloat(a.x),
      })));
    });
  });
}

// 네이버 지역검색 + 카카오 키워드검색을 동시에 돌려서 중복 제거하고 합친다.
// "검색" 버튼(전체 흐름)과 입력 중 자동완성 둘 다 이 함수를 그대로 재사용한다.
async function fetchMergedPlaces(query, locParam = '') {
  const [naverRes, kakaoRes] = await Promise.allSettled([
    fetch(`/api/naver-local-search?query=${encodeURIComponent(query)}`).then((r) => r.json()),
    fetch(`/api/kakao-search?query=${encodeURIComponent(query)}${locParam}`).then((r) => r.json()),
  ]);

  const merged = [];
  const seen = new Set();

  if (naverRes.status === 'fulfilled' && !naverRes.value.needsApiKey) {
    for (const p of naverRes.value.places || []) {
      if (seen.has(p.name)) continue;
      seen.add(p.name);
      merged.push({ name: p.name, address: p.address, category: p.category });
    }
  }
  if (kakaoRes.status === 'fulfilled' && !kakaoRes.value.needsApiKey) {
    for (const p of kakaoRes.value.places || []) {
      if (seen.has(p.name)) continue;
      seen.add(p.name);
      merged.push({ name: p.name, address: p.address, category: p.category, lat: p.lat, lng: p.lng });
    }
  }
  return merged;
}

// 검색창에 입력하는 동안 "서울 순대국"처럼 치는 즉시(타이핑 멈추고 0.35초 뒤) 자동완성 후보를 보여준다 —
// "검색" 버튼을 누르기 전에 바로 골라서 선택할 수 있게. 이미 받아둔 위치(userLocation)가 있으면
// 그대로 쓰고, 없다고 매번 새로 위치 권한을 묻지는 않는다(타이핑 중 권한 팝업이 뜨면 방해가 됨).
let autocompleteTimer = null;
mapSearchInput.addEventListener('input', () => {
  clearTimeout(autocompleteTimer);
  const query = mapSearchInput.value.trim();
  if (query.length < 2) return;
  if (naverMapAuthFailed || !naverMap || typeof naver === 'undefined' || !naver.maps.Service) return;

  autocompleteTimer = setTimeout(async () => {
    // 타이핑이 빨라서 여러 요청이 겹치면, 그 사이 입력값이 바뀐 낡은 결과는 버린다.
    const requestedQuery = query;
    const locParam = userLocation ? `&lat=${userLocation.lat}&lng=${userLocation.lng}` : '';
    const merged = await fetchMergedPlaces(requestedQuery, locParam);
    if (mapSearchInput.value.trim() !== requestedQuery) return;
    if (merged.length) renderResultList(merged.slice(0, 8));
  }, 350);
});

// 매장 위치 찾기는 항상 내 위치를 먼저 받은 뒤, 네이버 지역검색 + 카카오 키워드검색을 동시에 돌려서 합친다.
// 결과가 없으면 네이버 지오코딩(주소) → OSM(무료, 최후 수단) 순으로 대체.
async function searchStoreOnMap() {
  clearTimeout(autocompleteTimer); // "검색"을 바로 눌렀으면 입력 중 자동완성 예약은 취소
  // 아무것도 입력 안 하고 검색을 누르면, 회색 예시글자(placeholder)를 그대로 검색해줌
  let query = mapSearchInput.value.trim();
  if (!query && mapSearchInput.placeholder.startsWith('예: ')) {
    query = mapSearchInput.placeholder.replace(/^예:\s*/, '');
    mapSearchInput.value = query;
  }
  if (!query) return;
  if (naverMapAuthFailed) return; // 이미 안내 메시지 표시됨
  if (!naverMap || typeof naver === 'undefined' || !naver.maps.Service) {
    mapResultInfo.textContent = '지도 검색을 쓸 수 없어요. 매장명은 직접 입력해주세요.';
    return;
  }

  mapResultInfo.textContent = '내 위치 확인 중...';
  const loc = await getUserLocation(); // 무조건 먼저 내 위치를 받고 시작 (거부되면 null, 전국 기준으로 대체)

  mapResultInfo.textContent = '검색 중...';

  const locParam = loc ? `&lat=${loc.lat}&lng=${loc.lng}` : '';
  const merged = await fetchMergedPlaces(query, locParam);

  if (merged.length) {
    renderResultList(merged);
    return;
  }

  const geocodeCandidates = await geocodeQueryAllCandidates(query);
  if (geocodeCandidates.length) {
    renderResultList(geocodeCandidates);
    return;
  }

  await searchViaOsmFallback(query);
}

mapSearchBtn.addEventListener('click', searchStoreOnMap);
mapSearchInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); searchStoreOnMap(); }
});

window.addEventListener('load', initNaverMap);

uploadBox.addEventListener('click', (e) => {
  if (e.target !== photoInput) photoInput.click();
});

photoInput.addEventListener('change', () => {
  // 사진 선택창을 여러 번 열어서 한 장씩 골라도 이전에 고른 사진이 사라지지 않도록 누적함
  // (브라우저 기본 동작은 매번 새로 고른 파일로 통째로 교체해버림)
  const newFiles = Array.from(photoInput.files);
  const isDuplicate = (a, b) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;
  for (const file of newFiles) {
    if (!selectedFiles.some((f) => isDuplicate(f, file))) selectedFiles.push(file);
  }
  selectedFiles = selectedFiles.slice(0, 6);
  photoInput.value = ''; // 같은 파일을 다시 선택해도 change 이벤트가 발생하도록 초기화
  renderPreview();
});

function removeSelectedFile(index) {
  selectedFiles.splice(index, 1);
  renderPreview();
}

function renderPreview() {
  previewRow.innerHTML = '';
  if (!selectedFiles.length) {
    uploadEmpty.hidden = false;
    return;
  }
  uploadEmpty.hidden = true;
  selectedFiles.forEach((file, i) => {
    const url = URL.createObjectURL(file);
    const el = file.type.startsWith('video/')
      ? Object.assign(document.createElement('video'), { src: url, muted: true })
      : Object.assign(document.createElement('img'), { src: url });

    const wrap = document.createElement('div');
    wrap.className = 'preview-thumb';
    wrap.appendChild(el);

    if (i === 0) {
      const badge = document.createElement('div');
      badge.className = 'preview-cover-badge';
      badge.textContent = '대표';
      wrap.appendChild(badge);
    }

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'preview-remove';
    removeBtn.textContent = '×';
    removeBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      removeSelectedFile(i);
    });
    wrap.appendChild(removeBtn);

    previewRow.appendChild(wrap);
  });
}

// 여러 후보 이미지를 그리드로 그리고, 클릭하면 업로드 사진처럼 selectedFiles에 추가하는 공통 로직
function renderImageResults(container, images, creditText) {
  if (!images.length) {
    container.innerHTML = '<div class="blog-note">관련 이미지를 찾지 못했어요.</div>';
    return;
  }

  container.innerHTML = images
    .map((img, i) => `<div class="web-image-item" data-idx="${i}"><img src="${img.thumbnailUrl}" loading="lazy" /><span class="check">✓</span></div>`)
    .join('') + (creditText ? `<div class="image-credit">${creditText}</div>` : '');

  container.querySelectorAll('.web-image-item').forEach((el) => {
    el.addEventListener('click', async () => {
      if (selectedFiles.length >= 6) {
        container.insertAdjacentHTML('beforeend', '<div class="blog-note">사진은 최대 6장까지예요.</div>');
        return;
      }
      const img = images[Number(el.dataset.idx)];
      el.classList.add('selected');
      try {
        const proxyRes = await fetch(`/api/image-proxy?url=${encodeURIComponent(img.imageUrl)}`);
        if (!proxyRes.ok) throw new Error('이미지를 가져오지 못했어요');
        const blob = await proxyRes.blob();
        const file = new File([blob], `web-image-${Date.now()}.jpg`, { type: blob.type || 'image/jpeg' });
        selectedFiles.push(file);
        selectedFiles = selectedFiles.slice(0, 6);
        renderPreview();
      } catch (err) {
        el.classList.remove('selected');
        container.insertAdjacentHTML('beforeend', `<div class="blog-note">추가 실패: ${err.message}</div>`);
      }
    });
  });
}

// 실제 웹 이미지 — 다음/네이버/구글 이미지 검색과 AI 관련도 검수를 서버에서 한 번에 처리하는
// /api/real-images 하나만 부른다. 탭 전환 없이 한 그리드로 보여주고, 매장을 고르면(지도 검색/내 주변
// 추천) 자동으로 실행되며, 버튼은 매장명을 나중에 바꿨을 때 다시 찾는 용도로만 남겨둔다.
async function searchRealImages(storeName, address, category) {
  if (!storeName) return;

  realImageBtn.disabled = true;
  realImageArea.innerHTML = '<div class="blog-note">이미지 찾는 중...</div>';

  try {
    const res = await fetch('/api/real-images', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeName, address, category: category || selectedStoreCategory }),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok) throw new Error(data.error || '이미지 검색 실패');

    renderImageResults(realImageArea, data.images || [], `"${data.query}" 검색 결과 · 실제 매장 사진이 아닐 수 있어요`);
  } catch (err) {
    realImageArea.innerHTML = `<div class="blog-note">오류: ${err.message}</div>`;
  } finally {
    realImageBtn.disabled = false;
  }
}

realImageBtn.addEventListener('click', () => {
  const storeName = storeNameInput.value.trim();
  if (!storeName) {
    realImageArea.innerHTML = '<div class="blog-note">매장명을 먼저 입력해주세요.</div>';
    return;
  }
  searchRealImages(storeName, selectedStoreAddress);
});

// 스톡사진 — Pexels(카테고리/분위기 기준, 고품질)
async function searchStockImages(query) {
  webImageBtn && (webImageBtn.disabled = true);
  webImageArea.innerHTML = '<div class="blog-note">이미지 찾는 중...</div>';

  try {
    const res = await fetch(`/api/pexels-search?query=${encodeURIComponent(query)}`);
    const data = await parseJsonSafe(res);

    if (data.needsApiKey) {
      webImageArea.innerHTML = `<div class="blog-note">${data.message}</div>`;
      return;
    }
    if (!res.ok) throw new Error(data.error || '이미지 검색 실패');

    renderImageResults(webImageArea, data.images || [], '사진: Pexels · 실제 매장 사진이 아닌 분위기 참고용 스톡사진입니다');
  } catch (err) {
    webImageArea.innerHTML = `<div class="blog-note">오류: ${err.message}</div>`;
  } finally {
    webImageBtn && (webImageBtn.disabled = false);
  }
}

document.querySelectorAll('.category-chip:not(.category-chip-smart)').forEach((chip) => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.category-chip').forEach((c) => c.classList.remove('active'));
    chip.classList.add('active');
    searchStockImages(chip.dataset.q);
  });
});

// 매장 카테고리/이름/소개글에서 키워드를 찾아 어울리는 영어 스톡사진 검색어로 매핑
// (Pexels는 영어 검색이 훨씬 정확해서, 한글 업종명을 영어로 번역해주는 역할)
const CATEGORY_KEYWORD_MAP = [
  [['피자'], 'pizza restaurant'],
  [['치킨', '통닭'], 'fried chicken'],
  [['커피', '카페', '카훼'], 'cozy cafe coffee'],
  [['베이커리', '빵', '제과', '디저트', '케이크'], 'bakery dessert'],
  [['고기', '삼겹살', '갈비', '구이', '정육'], 'korean bbq grill meat'],
  [['횟집', '해물', '생선', '수산', '회'], 'fresh seafood sashimi'],
  [['초밥', '스시', '일식', '라멘', '돈카츠'], 'japanese sushi ramen'],
  [['중식', '짜장', '짬뽕', '중국'], 'chinese food'],
  [['분식', '떡볶이', '김밥'], 'korean street food tteokbokki'],
  [['국밥', '설렁탕', '해장국', '한식', '백반'], 'korean traditional restaurant'],
  [['냉면', '면', '국수'], 'korean noodles'],
  [['술집', '포차', '호프', '펍', '바'], 'bar pub night'],
  [['꽃', '플라워'], 'flower shop florist'],
  [['미용실', '헤어', '뷰티'], 'hair salon beauty'],
  [['카센터', '정비', '자동차'], 'car repair garage'],
  [['편의점', '마트'], 'convenience store'],
];

function detectStockCategoryQuery() {
  const text = `${selectedStoreCategory} ${storeNameInput.value} ${introTextInput.value}`;
  for (const [keywords, query] of CATEGORY_KEYWORD_MAP) {
    if (keywords.some((k) => text.includes(k))) return query;
  }
  return 'restaurant food'; // 매칭 안 되면 일반 음식점 느낌으로 기본값
}

const smartCategoryChip = document.getElementById('smartCategoryChip');
smartCategoryChip.addEventListener('click', () => {
  document.querySelectorAll('.category-chip').forEach((c) => c.classList.remove('active'));
  smartCategoryChip.classList.add('active');
  searchStockImages(detectStockCategoryQuery());
});

function showError(msg) {
  errorBox.hidden = false;
  errorBox.textContent = msg;
  statusBox.hidden = true;
  unlockHeavyButtons();
}

function setStatus(msg) {
  statusBox.hidden = false;
  statusText.textContent = msg;
}

generateBtn.addEventListener('click', async () => {
  errorBox.hidden = true;
  resultBox.hidden = true;

  const storeName = storeNameInput.value.trim();
  const introText = introTextInput.value.trim();

  if (!selectedFiles.length) return showError('사진을 1장 이상 올려주세요.');
  if (!storeName) return showError('매장명을 입력해주세요.');
  if (!introText) return showError('한 줄 소개를 입력해주세요.');

  lockHeavyButtons();
  posterArea.textContent = '준비 중...';
  reelsArea.textContent = '준비 중...';
  let stopStatusTimer = startElapsedTimer((s, remaining) => {
    setStatus(`AI가 홍보 문구를 쓰는 중... (${s}초 경과${remainingLabel(remaining)})`);
  }, 6);

  try {
    const textRes = await fetch('/api/generate-text', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeName,
        category: '소상공인',
        features: introText,
        purpose: '신규 고객 유치',
      }),
    });
    const textData = await parseJsonSafe(textRes);
    stopStatusTimer();
    if (!textRes.ok) throw new Error(textData.error || '문구 생성 실패');

    const flyerLines = String(textData.flyer_text || '').split('\n').filter(Boolean);
    const headline = flyerLines[0] || storeName;
    const subtext = flyerLines.slice(1).join(' ') || introText;

    resultBox.hidden = false;
    const combinedEstimate = 12 + selectedFiles.length * 7; // 릴스가 더 오래 걸려서 그 추정치에 맞춤
    stopStatusTimer = startElapsedTimer((s, remaining) => {
      setStatus(`포스터와 릴스를 동시에 만드는 중... (${s}초 경과${remainingLabel(remaining)})`);
    }, combinedEstimate);

    const posterPromise = generatePoster({ storeName, headline, subtext, address: selectedStoreAddress });
    const reelsPromise = generateReels({ storeName, introText, mood: moodSelect.value, address: selectedStoreAddress });

    await Promise.allSettled([posterPromise, reelsPromise]);
    stopStatusTimer();
    statusBox.hidden = true;
  } catch (err) {
    stopStatusTimer();
    showError(err.message || '알 수 없는 오류가 발생했습니다.');
  } finally {
    unlockHeavyButtons();
  }
});

// "준비 중..."이 안 바뀌고 계속 떠 있으면 서버가 멈춘 것처럼 보인다 — 몇 초 지났는지 1초마다
// 갱신해서 "지금도 진행 중"이라는 걸 보여준다. estimatedSeconds를 주면 대략 남은 시간도 같이
// 계산해서 넘겨준다 — 실제 소요 시간은 서버 상태에 따라 들쭉날쭉해서 어디까지나 "대략"이다.
function startElapsedTimer(render, estimatedSeconds) {
  let seconds = 0;
  const tick = () => {
    const remaining = estimatedSeconds ? Math.max(0, Math.round(estimatedSeconds - seconds)) : null;
    render(seconds, remaining);
  };
  tick();
  const id = setInterval(() => {
    seconds += 1;
    tick();
  }, 1000);
  return () => clearInterval(id);
}

// 남은 시간이 있으면 "약 N초 남음", 추정 시간을 넘기면 "조금만 더 기다려주세요"로 자연스럽게 전환.
function remainingLabel(remaining) {
  if (remaining === null || remaining === undefined) return '';
  return remaining > 0 ? ` · 약 ${remaining}초 남음` : ' · 조금만 더 기다려주세요';
}

async function generatePoster({ storeName, headline, subtext, address }) {
  const stopTimer = startElapsedTimer((s, remaining) => {
    posterArea.innerHTML = `<div class="spinner"></div><div class="blog-note">포스터 만드는 중... (${s}초 경과${remainingLabel(remaining)})</div>`;
  }, 8);
  try {
    const fd = new FormData();
    fd.append('photo', selectedFiles[0]);
    fd.append('storeName', storeName);
    fd.append('headline', headline);
    fd.append('subtext', subtext);
    if (address) fd.append('address', address);

    const res = await fetch('/api/poster', { method: 'POST', body: fd });
    const data = await parseJsonSafe(res);
    if (!res.ok) throw new Error(data.error || '포스터 생성 실패');

    posterArea.innerHTML = `
      <img src="${data.url}" alt="포스터" />
      <a class="download-link" href="${data.url}" download>포스터 다운로드</a>
    `;
    addShareButton(posterArea, data.url, 'poster.png', 'image/png');
  } catch (err) {
    posterArea.textContent = `포스터 생성 실패: ${err.message}`;
  } finally {
    stopTimer();
  }
}

// 컷마다 다른 자막을 사용자가 직접 입력하지 않아도, AI가 자동으로 채워준다.
// 키가 없거나 호출이 실패해도 조용히 넘어가고 서버가 기존처럼 caption 하나로 통일해서 쓴다.
async function fetchAutoCaptions(endpoint, body) {
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || data.needsApiKey) return null;
    return Array.isArray(data.captions) && data.captions.length ? data.captions : null;
  } catch {
    return null;
  }
}

// 릴스는 사진마다 AI 영상 생성이 붙으면서 몇 분까지 걸릴 수 있어, 요청 하나를 계속 붙들고
// 기다리면 중간에 끊길 위험이 있다(서버도 작업 ID만 즉시 응답하고 뒤에서 처리하는 방식으로
// 바뀌었다) — 여기서도 응답을 바로 받고, 완료될 때까지 3초 간격으로 상태만 조회한다.
const REELS_POLL_INTERVAL_MS = 3000;

async function pollReelsJob(jobId) {
  while (true) {
    const res = await fetch(`/api/reels/status/${jobId}`);
    const data = await parseJsonSafe(res);
    if (!res.ok) throw new Error(data.error || '릴스 상태 조회 실패');
    if (data.status === 'completed') return data.result;
    if (data.status === 'failed') throw new Error(data.error || '릴스 생성 실패');
    await new Promise((resolve) => setTimeout(resolve, REELS_POLL_INTERVAL_MS));
  }
}

async function generateReels({ storeName, introText, mood, address }) {
  const reelsEstimate = 60 + selectedFiles.length * 30;
  const stopTimer = startElapsedTimer((s, remaining) => {
    reelsArea.textContent = `릴스 만드는 중... (${s}초 경과${remainingLabel(remaining)})`;
  }, reelsEstimate);
  try {
    const fd = new FormData();
    selectedFiles.forEach((f) => fd.append('photos', f));
    if (mood) fd.append('mood', mood);
    if (storeName) fd.append('storeName', storeName);
    if (address) fd.append('address', address);
    if (selectedStoreCategory) fd.append('category', selectedStoreCategory);
    if (introText) fd.append('features', introText);

    const submitRes = await fetch('/api/reels', { method: 'POST', body: fd });
    const submitData = await parseJsonSafe(submitRes);
    if (!submitRes.ok) throw new Error(submitData.error || '릴스 생성 실패');

    const data = await pollReelsJob(submitData.jobId);

    reelsArea.innerHTML = `
      ${data.trimmedNote ? `<div class="blog-note">${data.trimmedNote}</div>` : ''}
      <video src="${data.url}" controls playsinline></video>
      <a class="download-link" href="${data.url}" download>릴스 다운로드</a>
    `;
    addShareButton(reelsArea, data.url, 'reels.mp4', 'video/mp4');
  } catch (err) {
    reelsArea.textContent = `릴스 생성 실패: ${err.message}`;
  } finally {
    stopTimer();
  }
}

const reviewInput = document.getElementById('reviewInput');
const reviewReplyBtn = document.getElementById('reviewReplyBtn');
const reviewReplyArea = document.getElementById('reviewReplyArea');

// 실제 리뷰 API는 없으니, 사장님이 형식을 바로 감 잡을 수 있도록 그럴듯한 예시 리뷰를 랜덤으로 채워둠
// (버튼 누르면 입력 없어도 이 예시로 바로 결과를 보여줘서 "써보고 이해하는" 방식)
const SAMPLE_REVIEWS = [
  '사장님이 친절하시고 음식도 정갈해요! 또 올게요',
  '맛있어요 근데 배달이 좀 늦었어요',
  '가격 대비 양이 많아서 만족스러웠습니다',
  '분위기 좋고 사진 찍기도 예뻐요 인생샷 건졌어요',
  '오래 기다렸는데 맛은 그저 그랬어요',
  '단골 됐어요 항상 친절하게 응대해주셔서 감사합니다',
  '재료가 신선하고 정성이 느껴지는 맛이었어요',
];
reviewInput.placeholder = `예: ${SAMPLE_REVIEWS[Math.floor(Math.random() * SAMPLE_REVIEWS.length)]}`;

reviewReplyBtn.addEventListener('click', async () => {
  let review = reviewInput.value.trim();
  if (!review && reviewInput.placeholder.startsWith('예: ')) {
    review = reviewInput.placeholder.replace(/^예:\s*/, '');
    reviewInput.value = review;
  }
  if (!review) {
    reviewReplyArea.innerHTML = '<div class="blog-note">리뷰 내용을 먼저 붙여넣어 주세요.</div>';
    return;
  }

  reviewReplyBtn.disabled = true;
  reviewReplyArea.innerHTML = '<div class="blog-note">답글 쓰는 중...</div>';

  try {
    const res = await fetch('/api/review-reply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeName: storeNameInput.value.trim(), review }),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok) throw new Error(data.error || '답글 생성 실패');

    const replies = data.replies || [];
    if (!replies.length) {
      reviewReplyArea.innerHTML = '<div class="blog-note">답글을 만들지 못했어요. 다시 시도해주세요.</div>';
      return;
    }

    reviewReplyArea.innerHTML = replies
      .map((r, i) => `
        <div class="blog-candidate" style="cursor:default;">
          ${r}
          <button type="button" class="secondary-btn copy-reply-btn" data-idx="${i}" style="margin-top:8px;">📋 복사하기</button>
        </div>
      `)
      .join('');

    reviewReplyArea.querySelectorAll('.copy-reply-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await navigator.clipboard.writeText(replies[Number(btn.dataset.idx)]);
        btn.textContent = '✅ 복사됨!';
        setTimeout(() => { btn.textContent = '📋 복사하기'; }, 1500);
      });
    });
  } catch (err) {
    reviewReplyArea.innerHTML = `<div class="blog-note">오류: ${err.message}</div>`;
  } finally {
    reviewReplyBtn.disabled = false;
  }
});

const webtoonBtn = document.getElementById('webtoonBtn');
const comicArea = document.getElementById('comicArea');
const cardNewsBtn = document.getElementById('cardNewsBtn');
const cardNewsArea = document.getElementById('cardNewsArea');
const generateAllBtn = document.getElementById('generateAllBtn');

// 릴스/카드뉴스/포토툰/AI 일러스트 만화는 전부 무료 서버가 감당하기 버거운 무거운 작업이다.
// 한 사람이 여러 버튼을 연달아 눌러서 이 요청들이 동시에 서버에 들어가면 서버가 죽는 걸
// 실제로 확인했다 — 하나라도 진행 중이면 나머지 버튼도 같이 잠가서 애초에 겹치지 않게 한다.
const HEAVY_BUTTONS = [generateBtn, cardNewsBtn, webtoonBtn, illustComicBtn, generateAllBtn];
function lockHeavyButtons() {
  HEAVY_BUTTONS.forEach((b) => { b.disabled = true; });
}
function unlockHeavyButtons() {
  HEAVY_BUTTONS.forEach((b) => { b.disabled = false; });
}

async function generateComic(endpoint, label) {
  if (selectedFiles.length < 2) {
    comicArea.innerHTML = `<div class="blog-note">만화는 사진이 최소 2장 필요해요.</div>`;
    return;
  }
  lockHeavyButtons();
  const comicEstimate = 8 + selectedFiles.length * 2;
  const stopTimer = startElapsedTimer((s, remaining) => {
    comicArea.innerHTML = `<div class="blog-note">${label} 만드는 중... (${s}초 경과${remainingLabel(remaining)})</div>`;
  }, comicEstimate);

  try {
    const storeName = storeNameInput.value.trim();
    const introText = introTextInput.value.trim();

    const fd = new FormData();
    selectedFiles.forEach((f) => fd.append('photos', f));
    fd.append('storeName', storeName);

    // 말풍선 대사는 AI가 자동으로 채워준다 — 실패하거나 키가 없으면 한 줄 소개를 첫 컷에만 넣는
    // 예전 방식으로 조용히 대체된다.
    const autoCaptions = await fetchAutoCaptions('/api/webtoon/captions', {
      storeName,
      category: selectedStoreCategory,
      features: introText,
      panelCount: Math.min(selectedFiles.length, 6),
    });
    fd.append('captions', JSON.stringify(autoCaptions || [introText]));

    const res = await fetch(endpoint, { method: 'POST', body: fd });
    const data = await parseJsonSafe(res);

    if (data.needsApiKey) {
      comicArea.innerHTML = `<div class="blog-note">${data.message}</div>`;
      return;
    }
    if (!res.ok) throw new Error(data.error || `${label} 생성 실패`);

    comicArea.innerHTML = `<img src="${data.url}" alt="${label}" /><a class="download-link" href="${data.url}" download>${label} 다운로드</a>`;
    addShareButton(comicArea, data.url, 'comic.png', 'image/png');
  } catch (err) {
    comicArea.innerHTML = `<div class="blog-note">${label} 생성 실패: ${err.message}</div>`;
  } finally {
    stopTimer();
    unlockHeavyButtons();
  }
}

webtoonBtn.addEventListener('click', () => generateComic('/api/webtoon', '포토툰'));

// 고객 리뷰 문장을 컷 수만큼 나눠서 말풍선 대사로 쓴다 — 문장 부호(. ! ?)로 먼저 나눠보고,
// 문장이 하나뿐이면(부호가 없는 짧은 리뷰가 많다) 쉼표로 한 번 더 시도한다.
function splitReviewIntoCaptions(review, count) {
  let parts = review.split(/(?<=[.!?~])\s+/).map((s) => s.trim()).filter(Boolean);
  if (parts.length < 2) {
    parts = review.split(/[,·]/).map((s) => s.trim()).filter(Boolean);
  }
  if (!parts.length) parts = [review.trim()];
  return Array.from({ length: count }, (_, i) => parts[i] || '');
}

async function runIllustComic() {
  if (selectedFiles.length < 2) {
    illustComicArea.innerHTML = '<div class="blog-note">AI 일러스트 만화는 사진이 최소 2장 필요해요.</div>';
    return;
  }
  lockHeavyButtons();
  const illustEstimate = 25 + Math.min(selectedFiles.length, 4) * 5;
  const stopTimer = startElapsedTimer((s, remaining) => {
    illustComicArea.innerHTML = `<div class="blog-note">AI 일러스트 만화 만드는 중... (${s}초 경과${remainingLabel(remaining)}, 그림체 변환이라 시간이 좀 걸려요)</div>`;
  }, illustEstimate);

  try {
    const storeName = storeNameInput.value.trim();
    const introText = introTextInput.value.trim();

    const fd = new FormData();
    selectedFiles.forEach((f) => fd.append('photos', f));
    fd.append('storeName', storeName);
    if (selectedStoreAddress) fd.append('address', selectedStoreAddress);

    // 실제 고객 리뷰가 붙여넣어져 있으면(리뷰 답글 칸) 그 내용을 말풍선에 그대로 쓰고,
    // 없으면 기존처럼 AI가 대사를 지어낸다.
    const reviewText = reviewInput.value.trim();
    const panelCount = Math.min(selectedFiles.length, 4);
    const autoCaptions = reviewText
      ? splitReviewIntoCaptions(reviewText, panelCount)
      : await fetchAutoCaptions('/api/webtoon/captions', {
          storeName,
          category: selectedStoreCategory,
          features: introText,
          panelCount,
        });
    fd.append('captions', JSON.stringify(autoCaptions || [introText]));

    const res = await fetch('/api/illustration-comic', { method: 'POST', body: fd });
    const data = await parseJsonSafe(res);

    if (data.needsApiKey) {
      illustComicArea.innerHTML = `<div class="blog-note">${data.message}</div>`;
      return;
    }
    if (!res.ok) throw new Error(data.error || 'AI 일러스트 만화 생성 실패');

    const replacedNote = data.quotaMessage
      ? `<div class="blog-note">${data.quotaMessage}</div>`
      : data.replacedIndexes && data.replacedIndexes.length
        ? `<div class="blog-note">일부 컷(${data.replacedIndexes.map((i) => i + 1).join(', ')}번)은 변환에 실패해 원본 사진으로 대체됐어요.</div>`
        : '';

    illustComicArea.innerHTML = `
      ${replacedNote}
      <img src="${data.url}" alt="AI 일러스트 만화" />
      <a class="download-link" href="${data.url}" download>AI 일러스트 만화 다운로드</a>
    `;
    addShareButton(illustComicArea, data.url, 'illust-comic.png', 'image/png');
  } catch (err) {
    illustComicArea.innerHTML = `<div class="blog-note">AI 일러스트 만화 생성 실패: ${err.message}</div>`;
  } finally {
    stopTimer();
    unlockHeavyButtons();
  }
}
illustComicBtn.addEventListener('click', runIllustComic);

async function runCardNews() {
  if (!selectedFiles.length) {
    cardNewsArea.innerHTML = '<div class="blog-note">사진을 1장 이상 올려주세요.</div>';
    return;
  }
  const storeName = storeNameInput.value.trim();
  const introText = introTextInput.value.trim();
  if (!storeName) {
    cardNewsArea.innerHTML = '<div class="blog-note">매장명을 먼저 입력해주세요.</div>';
    return;
  }

  lockHeavyButtons();
  const cardNewsEstimate = 6 + selectedFiles.length * 2;
  const stopTimer = startElapsedTimer((s, remaining) => {
    cardNewsArea.innerHTML = `<div class="blog-note">카드뉴스 만드는 중... (${s}초 경과${remainingLabel(remaining)})</div>`;
  }, cardNewsEstimate);

  try {
    // 슬라이드별 문구는 AI가 자동으로 만들어준다 — 실패하거나 키가 없으면 한 줄 소개를
    // 쉼표 단위로 나눠 채우는 예전 방식으로 조용히 대체된다.
    const parts = introText ? introText.split(/[,·]/).map((s) => s.trim()).filter(Boolean) : [];
    const fallbackCaptions = selectedFiles.map((_, i) => (i === 0 ? introText : parts[i - 1] || ''));
    const captions = await fetchAutoCaptions('/api/card-news/captions', {
      storeName,
      category: selectedStoreCategory,
      features: introText,
      slideCount: selectedFiles.length,
    }) || fallbackCaptions;

    const fd = new FormData();
    selectedFiles.forEach((f) => fd.append('photos', f));
    fd.append('storeName', storeName);
    fd.append('headline', captions[0] || introText || storeName);
    fd.append('address', selectedStoreAddress);
    fd.append('captions', JSON.stringify(captions));

    const res = await fetch('/api/card-news', { method: 'POST', body: fd });
    const data = await parseJsonSafe(res);
    if (!res.ok) throw new Error(data.error || '카드뉴스 생성 실패');

    const urls = data.urls || [];
    cardNewsArea.innerHTML = urls
      .map((url, i) => `
        <div class="card-news-slide">
          <img src="${url}" alt="카드뉴스 ${i + 1}" />
          <a class="download-link" href="${url}" download>${i + 1}장 다운로드</a>
        </div>
      `)
      .join('');
  } catch (err) {
    cardNewsArea.innerHTML = `<div class="blog-note">카드뉴스 생성 실패: ${err.message}</div>`;
  } finally {
    stopTimer();
    unlockHeavyButtons();
  }
}
cardNewsBtn.addEventListener('click', runCardNews);

// 세 가지를 한 번에 순서대로 만든다 — 서버가 무거운 작업을 동시에 못 버텨서(위 HEAVY_BUTTONS
// 주석 참고) 병렬이 아니라 하나씩 기다렸다가 다음으로 넘어간다. 하나가 실패해도(사진 부족 등)
// 나머지는 계속 진행한다.
generateAllBtn.addEventListener('click', async () => {
  generateAllBtn.disabled = true;
  try {
    await runCardNews();
    await generateComic('/api/webtoon', '포토툰');
    await runIllustComic();
  } finally {
    generateAllBtn.disabled = false;
  }
});

// Web Share API — 네이티브 공유 시트로 인스타그램 등에 바로 공유 (API 심사 불필요)
async function addShareButton(container, url, filename, mimeType) {
  if (!navigator.share) return; // 데스크톱 등 미지원 브라우저는 다운로드 링크만 유지

  const btn = document.createElement('button');
  btn.className = 'share-link';
  btn.textContent = '📤 공유하기 (인스타 등)';
  btn.addEventListener('click', async () => {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const file = new File([blob], filename, { type: mimeType });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: '소상공인 딸깍!' });
      } else {
        await navigator.share({ url: window.location.origin + url });
      }
    } catch (err) {
      if (err.name !== 'AbortError') console.error('share error:', err);
    }
  });
  container.appendChild(btn);
}
