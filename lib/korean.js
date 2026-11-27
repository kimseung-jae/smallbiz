// 한글 받침 유무에 따라 올바른 조사를 골라줌 — "OO을(를)" 같은 어색한 표기 대신 자연스러운 문장을 위해
function hasBatchim(word) {
  const lastChar = String(word || '').trim().slice(-1);
  const code = lastChar.charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) return true;
  return (code - 0xac00) % 28 !== 0;
}

function josa(word, withBatchim, withoutBatchim) {
  return hasBatchim(word) ? withBatchim : withoutBatchim;
}

module.exports = { hasBatchim, josa };
