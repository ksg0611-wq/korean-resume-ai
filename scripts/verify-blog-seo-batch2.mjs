/**
 * 블로그 신규 3편 (2026-11-30) SEO·구조·렌더링 검증 스크립트
 * 사용: node scripts/verify-blog-seo-batch2.mjs [BASE_URL]  (미지정 시 로컬 next start 3096 기동)
 */
import path from "node:path";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const jitiModule = require(path.resolve(process.cwd(), "node_modules/jiti"));
const createJiti =
  jitiModule.createJiti || (typeof jitiModule === "function" ? jitiModule : jitiModule.default);
const jiti = createJiti(import.meta.url, { alias: { "@": path.resolve(process.cwd(), "src") } });
const { blogPosts } = await jiti.import(path.resolve(process.cwd(), "src/lib/blogData.ts"));
const { extractFaq, parseMarkdownBlocks } = await jiti.import(
  path.resolve(process.cwd(), "src/lib/blogMarkdown.ts")
);

const NEW_SLUGS = [
  "cover-letter-char-byte-guide",
  "public-institution-1min-self-intro",
  "ncs-job-description-resume-guide",
];

const EXPECTED_META = {
  "cover-letter-char-byte-guide": {
    title: "공공기관 자소서 글자수 세기: 공백 포함·제외·바이트 기준과 분량 조절법",
    excerpt:
      "공백 포함 500자, 공백 제외 700자, 1,500바이트까지 기관마다 다른 자소서 분량 기준을 정리했습니다. 한글 2바이트·3바이트 차이와 글자수가 남거나 모자랄 때 줄이고 늘리는 실전 순서를 안내합니다.",
    ctaTarget: "/",
    ctaLabel: "내 자소서 글자수·바이트와 완성도를 무료 진단으로 확인하기",
    links: [
      "/blog/ncs-cover-letter-question-types",
      "/blog/blind-hiring-cover-letter-banned-expressions",
    ],
    expectTable: true,
    expectBlockquotes: 0,
  },
  "public-institution-1min-self-intro": {
    title: "공공기관 면접 1분 자기소개, 꼬리질문을 이끄는 300자 대본 구조와 예시",
    excerpt:
      "공공기관 면접 1분 자기소개는 250~330자(말속도 기준 약 50~60초)가 적당합니다. 직무 역량과 경험을 압축하는 3단 구조, 사무직·기술직 예시 대본, 피해야 할 표현을 정리했습니다.",
    ctaTarget: "/interview",
    ctaLabel: "내 자소서로 1분 자기소개 대본 만들고 채점받기",
    links: [
      "/blog/public-institution-personality-interview",
      "/blog/interview-probing-question-tips",
    ],
    expectTable: true,
    expectBlockquotes: 2,
  },
  "ncs-job-description-resume-guide": {
    title: "공공기관 직무기술서 읽는 법: 자격요건·우대사항을 자소서에 녹이는 4단계",
    excerpt:
      "공고문에 첨부된 NCS 직무기술서에서 자소서 소재를 뽑아내는 방법을 정리했습니다. 필요지식·필요기술·직무수행태도를 내 경험과 연결하는 4단계와 없는 경험을 억지로 쓰지 않는 원칙을 안내합니다.",
    ctaTarget: "/jobs",
    ctaLabel: "진행 중인 공공기관 공고 보고 맞춤 자소서 바로 시작하기",
    links: [
      "/blog/ncs-cover-letter-question-types",
      "/blog/star-method-resume",
    ],
    expectTable: true,
    expectBlockquotes: 0,
  },
};

// ── 1. 데이터 무결성 & 작성 원칙 검증 ──
assert.equal(blogPosts.length, 21, "should have 18 + 3 = 21 blog posts");

for (const slug of NEW_SLUGS) {
  const post = blogPosts.find((p) => p.slug === slug);
  const exp = EXPECTED_META[slug];
  assert.ok(post, `post ${slug} must exist`);
  assert.equal(post.title, exp.title);
  assert.equal(post.excerpt, exp.excerpt);
  assert.equal(post.date, "2026-11-30");
  assert.equal(post.format, "markdown");
  assert.equal(post.ctaTarget, exp.ctaTarget);
  assert.equal(post.ctaLabel, exp.ctaLabel);
  assert.ok(post.ctaDescription, `${slug} must have per-post ctaDescription`);

  // 금지 문구 검증: 제목·설명·CTA에 '합격' 0건
  for (const field of [post.title, post.excerpt, post.ctaLabel, post.ctaDescription]) {
    assert.ok(!/합격/.test(field), `${slug}: '합격' forbidden in title/description/CTA`);
  }
  assert.ok(!/합격/.test(post.content), `${slug}: '합격' absent in body`);
  assert.ok(!/Korea Resume AI/i.test(post.content), `${slug}: no service promo in body`);

  // 분량 검증 (공백 포함 1,800~2,400자 내외)
  const plain = post.content
    .split("\n")
    .filter((l) => !/^\|[\s:|-]+\|$/.test(l))
    .map((l) =>
      l
        .replace(/^#{1,4} /, "")
        .replace(/^> ?/, "")
        .replace(/^- /, "")
        .replace(/^\d+\. /, "")
        .replace(/\*\*/g, "")
        .replace(/\|/g, " ")
    )
    .join("");
  assert.ok(
    plain.length >= 1800 && plain.length <= 2450,
    `${slug}: plain char count ${plain.length} outside 1800..2450`
  );

  // 블록 구조 (h2 + h3 + table + blockquote + FAQ 3개)
  const blocks = parseMarkdownBlocks(post.content);
  const h2Count = blocks.filter((b) => b.type === "h2").length;
  const h3Count = blocks.filter((b) => b.type === "h3").length;
  const tableCount = blocks.filter((b) => b.type === "table").length;
  const quoteBlocks = blocks.filter((b) => b.type === "quote");
  assert.ok(h2Count >= 4, `${slug} should have >= 4 h2 headings (got ${h2Count})`);
  assert.ok(h3Count >= 1, `${slug} should have >= 1 h3 headings (got ${h3Count})`);
  if (exp.expectTable) assert.ok(tableCount >= 1, `${slug} should have table`);
  assert.equal(quoteBlocks.length, exp.expectBlockquotes, `${slug} blockquote count`);

  if (slug === "public-institution-1min-self-intro") {
    for (const q of quoteBlocks) {
      assert.ok(
        q.text.length >= 280 && q.text.length <= 310,
        `1min script length ${q.text.length} must be 280..310`
      );
    }
  }

  const faq = extractFaq(post.content);
  assert.equal(faq.length, 3, `${slug} must extract exactly 3 FAQ items`);
}

// 기존 NCS 글의 relatedLinks 확인
const ncsPost = blogPosts.find((p) => p.slug === "ncs-cover-letter-question-types");
assert.ok(
  ncsPost.relatedLinks?.some((l) => l.href === "/blog/ncs-job-description-resume-guide"),
  "ncs-cover-letter-question-types must link to ncs-job-description-resume-guide"
);

// 직전 Nov 16 3편의 h2 보존 회귀 체크
for (const prevSlug of [
  "blind-hiring-cover-letter-banned-expressions",
  "ncs-cover-letter-question-types",
  "public-institution-personality-interview",
]) {
  const prev = blogPosts.find((p) => p.slug === prevSlug);
  const prevBlocks = parseMarkdownBlocks(prev.content);
  assert.ok(prevBlocks.filter((b) => b.type === "h2").length >= 6, `${prevSlug} h2 preserved`);
  assert.equal(extractFaq(prev.content).length, 3, `${prevSlug} FAQ=3 preserved`);
}

console.log("PASS 1: Data, char counts, 280-310 script lengths, h2/h3, FAQ=3, internal links, zero '합격' verified");

// ── 2. HTTP / HTML / SEO / JSON-LD / Sitemap 검증 ──
let base = process.argv[2];
let proc = null;
if (!base) {
  const port = 3096;
  base = `http://127.0.0.1:${port}`;
  proc = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", String(port), "-H", "127.0.0.1"],
    { cwd: process.cwd(), stdio: ["ignore", "pipe", "pipe"] }
  );
  let ok = false;
  for (let i = 0; i < 60 && !ok; i++) {
    try {
      ok = (await fetch(`${base}/blog`)).ok;
    } catch {}
    if (!ok) await new Promise((r) => setTimeout(r, 250));
  }
  assert.ok(ok, "next start server ready");
}

const decode = (s) =>
  s
    .replace(/<!-- -->/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");

try {
  for (const slug of NEW_SLUGS) {
    const exp = EXPECTED_META[slug];
    const post = blogPosts.find((p) => p.slug === slug);
    const res = await fetch(`${base}/blog/${slug}`);
    assert.equal(res.status, 200, `${slug} HTTP 200`);
    const html = await res.text();

    assert.ok(
      html.includes(`<link rel="canonical" href="https://korea-resume.com/blog/${slug}"/>`),
      `${slug} self-referencing canonical`
    );
    assert.ok(
      decode(html).includes(`<title>${exp.title} | Korea Resume AI</title>`),
      `${slug} unique title`
    );
    assert.ok(
      html.includes(`name="description" content="${exp.excerpt}"`),
      `${slug} meta description`
    );

    const ldScripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
      (m) => JSON.parse(m[1])
    );
    const article = ldScripts.find((x) => x["@type"] === "Article");
    const faq = ldScripts.find((x) => x["@type"] === "FAQPage");
    assert.ok(article, `${slug} Article JSON-LD`);
    assert.equal(article.mainEntityOfPage["@id"], `https://korea-resume.com/blog/${slug}`);
    assert.equal(article.datePublished, "2026-11-30");
    assert.ok(faq && faq.mainEntity.length === 3, `${slug} FAQPage JSON-LD (3 Q&A)`);

    const h2s = [...html.matchAll(/<h2[^>]*>/g)].length;
    const h3s = [...html.matchAll(/<h3[^>]*>/g)].length;
    assert.ok(h2s >= 4, `${slug} rendered h2 (${h2s})`);
    assert.ok(h3s >= 1, `${slug} rendered h3 (${h3s})`);
    if (exp.expectTable) assert.ok(/<table/.test(html), `${slug} rendered table`);
    if (exp.expectBlockquotes > 0) {
      assert.equal(
        [...html.matchAll(/<blockquote/g)].length,
        exp.expectBlockquotes,
        `${slug} rendered blockquotes`
      );
    }

    for (const href of exp.links) {
      assert.ok(html.includes(`href="${href}"`), `${slug} internal link ${href}`);
    }
    assert.ok(html.includes(`href="${exp.ctaTarget}"`), `${slug} CTA target ${exp.ctaTarget}`);
    assert.ok(html.includes(exp.ctaLabel), `${slug} CTA label`);
    assert.ok(html.includes(post.ctaDescription), `${slug} CTA description`);
    for (const banned of ["이론은 끝났습니다", "완벽한 구조", "1분 만에", "알아서 작성"]) {
      assert.ok(!html.includes(banned), `${slug} must not include legacy CTA phrase: ${banned}`);
    }

    console.log(
      `  ${slug}: HTTP 200, canonical OK, Article+FAQPage(3) OK, h2=${h2s}, h3=${h3s}, quotes=${exp.expectBlockquotes}`
    );
  }

  // 기존 NCS 글의 하단 관련 글 링크 렌더링 확인
  const ncsHtml = await (await fetch(`${base}/blog/ncs-cover-letter-question-types`)).text();
  assert.ok(
    ncsHtml.includes('href="/blog/ncs-job-description-resume-guide"'),
    "ncs post renders relatedLink to ncs-job-description-resume-guide"
  );

  // /blog 목록 상단 1~3위 노출 확인
  const listHtml = await (await fetch(`${base}/blog`)).text();
  const order = [...listHtml.matchAll(/href="\/blog\/([a-z0-9-]+)"/g)].map((m) => m[1]);
  assert.deepEqual(order.slice(0, 3), NEW_SLUGS, "new 3 posts must be top 1~3 on /blog");

  // sitemap.xml lastmod 2026-11-30 포함 확인
  const sm = await (await fetch(`${base}/sitemap.xml`)).text();
  for (const slug of NEW_SLUGS) {
    const m = sm.match(
      new RegExp(`<loc>https://korea-resume.com/blog/${slug}</loc>\\s*<lastmod>([^<]+)</lastmod>`)
    );
    assert.ok(m, `sitemap contains ${slug}`);
    assert.ok(m[1].startsWith("2026-11-30"), `sitemap lastmod starts with 2026-11-30 (got ${m[1]})`);
  }

  console.log(
    "PASS 2: HTTP 200, canonical, title/description, Article+FAQPage(3), h2/h3/table/quotes, internal links, /blog top 1-3, sitemap lastmod verified"
  );
} finally {
  if (proc) proc.kill();
}
