/* Paillier additively homomorphic encryption with BigInt.
   Small on purpose: this powers the demo on the page. Use a vetted library for anything real. */
(function (root) {
  "use strict";

  function randBytes(len) {
    var a = new Uint8Array(len);
    root.crypto.getRandomValues(a);
    return a;
  }
  function bytesToBig(a) {
    var hex = "";
    for (var i = 0; i < a.length; i++) hex += (a[i] < 16 ? "0" : "") + a[i].toString(16);
    return BigInt("0x" + (hex || "0"));
  }
  // uniform integer with exactly `bits` bits (top bit set)
  function randBits(bits) {
    var bytes = Math.ceil(bits / 8);
    var x = bytesToBig(randBytes(bytes));
    x &= (1n << BigInt(bits)) - 1n;
    return x | (1n << BigInt(bits - 1));
  }
  // uniform integer in [1, n)
  function randBelow(n) {
    var bits = n.toString(2).length, bytes = Math.ceil(bits / 8), mask = (1n << BigInt(bits)) - 1n, x;
    do { x = bytesToBig(randBytes(bytes)) & mask; } while (x === 0n || x >= n);
    return x;
  }
  function modPow(b, e, m) {
    var r = 1n; b %= m;
    while (e > 0n) {
      if (e & 1n) r = (r * b) % m;
      b = (b * b) % m;
      e >>= 1n;
    }
    return r;
  }
  function gcd(a, b) { while (b) { var t = a % b; a = b; b = t; } return a; }
  function modInv(a, m) {
    var r0 = m, r1 = ((a % m) + m) % m, t0 = 0n, t1 = 1n;
    while (r1 !== 0n) {
      var q = r0 / r1, r2 = r0 - q * r1, t2 = t0 - q * t1;
      r0 = r1; r1 = r2; t0 = t1; t1 = t2;
    }
    if (r0 !== 1n) throw new Error("not invertible");
    return ((t0 % m) + m) % m;
  }
  var SMALL = [3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n, 41n, 43n, 47n];
  function isProbablePrime(n, rounds) {
    if (n < 2n) return false;
    if (n === 2n) return true;
    if (!(n & 1n)) return false;
    for (var i = 0; i < SMALL.length; i++) { if (n === SMALL[i]) return true; if (n % SMALL[i] === 0n) return false; }
    var d = n - 1n, s = 0;
    while (!(d & 1n)) { d >>= 1n; s++; }
    for (var k = 0; k < (rounds || 24); k++) {
      var a = randBelow(n - 3n) + 1n;           // 2 .. n-2
      var x = modPow(a, d, n);
      if (x === 1n || x === n - 1n) continue;
      var composite = true;
      for (var r = 1; r < s; r++) {
        x = (x * x) % n;
        if (x === n - 1n) { composite = false; break; }
      }
      if (composite) return false;
    }
    return true;
  }
  function genPrime(bits) {
    for (;;) {
      var p = randBits(bits) | 1n;
      if (isProbablePrime(p)) return p;
    }
  }

  function generateKeys(bits) {
    var half = bits >> 1, p, q, n;
    do {
      p = genPrime(half); q = genPrime(half); n = p * q;
    } while (p === q || n.toString(2).length !== bits || gcd(n, (p - 1n) * (q - 1n)) !== 1n);
    var lambda = ((p - 1n) * (q - 1n)) / gcd(p - 1n, q - 1n);
    var n2 = n * n;
    return { pub: { n: n, n2: n2, bits: bits }, priv: { n: n, n2: n2, lambda: lambda, mu: modInv(lambda, n) } };
  }
  // g = n + 1, so g^m mod n^2 = 1 + m*n
  function encrypt(pub, m) {
    var mm = ((BigInt(m) % pub.n) + pub.n) % pub.n, r;
    do { r = randBelow(pub.n); } while (gcd(r, pub.n) !== 1n);
    return ((1n + mm * pub.n) % pub.n2) * modPow(r, pub.n, pub.n2) % pub.n2;
  }
  // multiplying ciphertexts adds the plaintexts
  function add(pub) {
    var c = 1n;
    for (var i = 1; i < arguments.length; i++) c = (c * arguments[i]) % pub.n2;
    return c;
  }
  function decrypt(priv, c) {
    var u = modPow(c, priv.lambda, priv.n2);
    var m = (((u - 1n) / priv.n) * priv.mu) % priv.n;
    return m > priv.n / 2n ? m - priv.n : m;   // signed decode
  }

  root.Paillier = { generateKeys: generateKeys, encrypt: encrypt, add: add, decrypt: decrypt };
})(typeof globalThis !== "undefined" ? globalThis : this);
