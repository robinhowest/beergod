// Motor de busca precisa para o catálogo BeerGod
// - Normaliza acentos, caixa e separadores (ex: "24/25" -> ["24", "25"])
// - Exige que TODOS os termos relevantes da busca correspondam (lógica AND)
// - Usa correspondência por fronteira de palavra (exata ou prefixo), evitando
//   falsos positivos no meio de palavras (ex: "real" não casa com "villarreal")
// - Evita poluição de descrições genéricas ("tecido respirável", "Brasileirão", etc.)
// - Ordena resultados por relevância quando não há ordenação manual por preço

const STOPWORDS = new Set([
  'de',
  'da',
  'do',
  'das',
  'dos',
  'e',
  'a',
  'o',
  'as',
  'os',
  'em',
  'no',
  'na',
  'para',
  'com',
]);

const ROMAN_NUMERALS = new Set(['i', 'ii', 'iii', 'iv', 'v']);

export function normalizeSearchText(str = '') {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[/\\\-_.,·|()[\]{}:;!?+"'`]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractWords(str = '') {
  const norm = normalizeSearchText(str);
  return norm ? norm.split(' ') : [];
}

export function tokenizeQuery(rawQuery = '') {
  const words = extractWords(rawQuery);
  if (words.length <= 1) return words;
  const meaningful = words.filter((w) => !STOPWORDS.has(w));
  return meaningful.length > 0 ? meaningful : words;
}

function getCategoryKeywords(product) {
  const isBoot = Boolean(
    product?.category?.chuteiras || product?.category === 'chuteiras'
  );
  const isSocks = Boolean(
    product?.category?.meias || product?.category === 'meias'
  );

  const keywords = isBoot
    ? ['chuteira', 'chuteiras']
    : isSocks
      ? ['meia', 'meias', 'meiao']
      : ['camisa', 'camisas', 'manto', 'blusa'];

  if (product?.selection) {
    keywords.push('selecao', 'selecoes');
  }

  return keywords;
}

function matchesTwoDigitYear(word, twoDigitToken) {
  return word === twoDigitToken || (/^(19|20)\d{2}$/.test(word) && word.endsWith(twoDigitToken));
}

function matchesFourDigitYear(word, fourDigitToken) {
  return word === fourDigitToken || (word.length === 2 && fourDigitToken.endsWith(word));
}

function scoreTokenInWords(token, words, { exactScore, prefixScore, allowPrefix, allowYearBridge = false }) {
  let best = 0;

  for (let idx = 0; idx < words.length; idx += 1) {
    const word = words[idx];
    if (word === token) {
      const score = exactScore + (idx === 0 ? 40 : 0);
      if (score > best) best = score;
      continue;
    }

    if (allowYearBridge) {
      if (/^\d{2}$/.test(token) && matchesTwoDigitYear(word, token)) {
        const score = Math.round(exactScore * 0.85);
        if (score > best) best = score;
        continue;
      }
      if (/^(19|20)\d{2}$/.test(token) && matchesFourDigitYear(word, token)) {
        const score = Math.round(exactScore * 0.75);
        if (score > best) best = score;
        continue;
      }
    }

    if (allowPrefix && word.startsWith(token)) {
      const score = prefixScore + (idx === 0 ? 20 : 0);
      if (score > best) best = score;
    }
  }

  return best;
}

/**
 * Calcula a pontuação de relevância de um produto para a busca informada.
 * Retorna 0 quando o produto não corresponde com precisão à pesquisa.
 */
export function scoreProductMatch(product, rawQuery) {
  const normalizedQuery = normalizeSearchText(rawQuery);
  if (!normalizedQuery) return 1;

  const tokens = tokenizeQuery(rawQuery);
  if (tokens.length === 0) return 1;

  const nameNorm = normalizeSearchText(product?.name);
  const clubNorm = normalizeSearchText(product?.club);
  const nameWords = nameNorm ? nameNorm.split(' ') : [];
  const clubWords = clubNorm ? clubNorm.split(' ') : [];
  const seasonWords = extractWords(product?.season);
  const shirtTypeWords = extractWords(product?.shirtType);
  const leagueWords = extractWords(product?.league);
  const categoryWords = getCategoryKeywords(product);

  const isSingleToken = tokens.length === 1;
  let totalScore = 0;

  for (const token of tokens) {
    const isRoman = ROMAN_NUMERALS.has(token);
    const isTwoDigitYear = /^\d{2}$/.test(token);
    const isFourDigitYear = /^(19|20)\d{2}$/.test(token);
    const isYearLike = isTwoDigitYear || isFourDigitYear;

    // Numerais romanos (I, II, III) e termos de 1 letra em buscas compostas exigem palavra exata
    const allowPrimaryPrefix = !isRoman && !isYearLike && (token.length >= 2 || isSingleToken);
    const allowSecondaryPrefix = !isRoman && !isYearLike && token.length >= 3;
    // Para ligas, exige palavra exata (ou prefixo longo >= 8 chars) para evitar que
    // "brasil" (6 letras) case com "brasileirao" e traga todos os clubes do Brasileirão.
    const allowLeaguePrefix = !isRoman && !isYearLike && token.length >= 8;
    const allowCategoryPrefix = !isRoman && !isYearLike && token.length >= 4;

    const nameScore = scoreTokenInWords(token, nameWords, {
      exactScore: 120,
      prefixScore: 70,
      allowPrefix: allowPrimaryPrefix,
      allowYearBridge: isYearLike,
    });

    const clubScore = scoreTokenInWords(token, clubWords, {
      exactScore: 100,
      prefixScore: 55,
      allowPrefix: allowPrimaryPrefix,
      allowYearBridge: false,
    });

    const seasonScore = scoreTokenInWords(token, seasonWords, {
      exactScore: 55,
      prefixScore: 35,
      allowPrefix: false,
      allowYearBridge: isYearLike,
    });

    const typeScore = scoreTokenInWords(token, shirtTypeWords, {
      exactScore: 50,
      prefixScore: 35,
      allowPrefix: allowSecondaryPrefix,
      allowYearBridge: false,
    });

    const leagueScore = scoreTokenInWords(token, leagueWords, {
      exactScore: 40,
      prefixScore: 25,
      allowPrefix: allowLeaguePrefix,
      allowYearBridge: false,
    });

    const categoryScore = scoreTokenInWords(token, categoryWords, {
      exactScore: 25,
      prefixScore: 15,
      allowPrefix: allowCategoryPrefix,
      allowYearBridge: false,
    });

    const bestTokenScore = Math.max(
      nameScore,
      clubScore,
      seasonScore,
      typeScore,
      leagueScore,
      categoryScore
    );

    // Lógica AND estrita: se qualquer termo da pesquisa não casar, descarta o produto
    if (bestTokenScore === 0) {
      return 0;
    }

    totalScore += bestTokenScore;
  }

  // Bônus por correspondência exata ou de frase contígua no nome / clube
  if (nameNorm === normalizedQuery) {
    totalScore += 1000;
  } else if (
    nameNorm.startsWith(`${normalizedQuery} `) ||
    (normalizedQuery.length >= 3 && nameNorm.startsWith(normalizedQuery))
  ) {
    totalScore += 500;
  } else if (` ${nameNorm} `.includes(` ${normalizedQuery} `)) {
    totalScore += 300;
  }

  if (clubNorm && clubNorm === normalizedQuery) {
    totalScore += 450;
  }

  return totalScore;
}

export function matchesPreciseSearch(product, rawQuery) {
  return scoreProductMatch(product, rawQuery) > 0;
}

export function filterAndRankProducts(list, rawQuery, sortBy = 'recent') {
  const hasQuery = Boolean(rawQuery && String(rawQuery).trim().length > 0);

  if (!hasQuery) {
    const copy = [...list];
    if (sortBy === 'price_asc') {
      copy.sort((a, b) => (a.promotion || a.price) - (b.promotion || b.price));
    } else if (sortBy === 'price_desc') {
      copy.sort((a, b) => (b.promotion || b.price) - (a.promotion || a.price));
    }
    return copy;
  }

  const scored = [];
  for (let idx = 0; idx < list.length; idx += 1) {
    const product = list[idx];
    const score = scoreProductMatch(product, rawQuery);
    if (score > 0) {
      scored.push({ product, score, idx });
    }
  }

  if (sortBy === 'price_asc') {
    scored.sort(
      (a, b) =>
        (a.product.promotion || a.product.price) -
          (b.product.promotion || b.product.price) || b.score - a.score
    );
  } else if (sortBy === 'price_desc') {
    scored.sort(
      (a, b) =>
        (b.product.promotion || b.product.price) -
          (a.product.promotion || a.product.price) || b.score - a.score
    );
  } else {
    // Relevância primeiro, preservando a ordem original em caso de empate
    scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
  }

  return scored.map((entry) => entry.product);
}
