/**
 * 사단법인 인천도시농업네트워크 디지털 아카이브 - Gemini AI 보안 서버리스 엔드포인트
 * 배포 환경: Vercel Serverless Functions (Node.js 18+ 내장 fetch 사용, 별도 패키지 설치 불필요)
 * 환경 변수 설정 필수: GEMINI_API_KEY (Google AI Studio 발급 키)
 */

module.exports = async function handler(req, res) {
  // CORS 헤더 설정 (동일 도메인 및 서브도메인 허용)
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed. Use POST.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: 'GEMINI_API_KEY 환경 변수가 설정되지 않았습니다. Vercel Settings > Environment Variables에서 등록해 주세요.'
    });
  }

  try {
    const { query, contextData } = req.body || {};
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ error: '질문(query)이 비어 있습니다.' });
    }

    const systemInstruction = `당신은 '사단법인 인천도시농업네트워크(인도농)'의 20년 역사(2007~2026)를 안내하는 공식 디지털 아카이브 AI 데이터 큐레이터입니다.
반드시 제공된 아카이브 데이터(JSON)만을 근거로 정확하게 답변하세요.
개인정보 보호 원칙: 데이터에 공식 등재된 대표·이사·감사·운영위원·지부대표·상근직책자 외 일반 회원의 실명은 데이터에 표기된 마스킹 형태(예: 홍○숙)를 그대로 유지하고 절대 추측하거나 복원하지 마세요. 또한 일반 명사(정기총회, 공동체텃밭, 도림텃밭 등)를 절대 마스킹하지 마세요.
재정 정보 원칙: 결산·예산 총액, 달성률, 이월금, 후원모금 총액 등 공개 요약 수치만 안내하세요.

반드시 아래 JSON 스키마 형식으로만 응답하세요:
{
  "headline": "핵심 결론 한 줄 요약",
  "summary": "질문에 대한 입체적 분석 해설 (2~4문장, 구체적 연도와 수치 포함)",
  "chart": {
    "show": true,
    "type": "line 또는 bar 또는 doughnut",
    "title": "차트 제목",
    "labels": ["항목1", "항목2"],
    "datasets": [
      { "label": "지표명", "data": [100, 200] }
    ]
  },
  "table": {
    "headers": ["열1", "열2", "열3"],
    "rows": [["값1", "값2", "값3"]]
  },
  "timeline": [
    { "year": "연도", "title": "사건명", "detail": "핵심 내용" }
  ],
  "followUps": ["연관 심화 질문 1", "연관 심화 질문 2", "연관 심화 질문 3"]
}`;

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `[아카이브 마스터 데이터]\n${JSON.stringify(contextData)}\n\n[사용자 질문]\n${query}`
              }
            ]
          }
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.2
        }
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      return res.status(response.status).json({ error: `Gemini API 호출 오류: ${errText}` });
    }

    const result = await response.json();
    const rawText = result?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const parsed = JSON.parse(rawText);

    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(500).json({ error: err.message || '서버 내부 오류가 발생했습니다.' });
  }
};
