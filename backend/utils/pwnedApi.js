const crypto = require('crypto');

/**
 * Checks if a password has been breached using the Have I Been Pwned API.
 * Uses k-Anonymity (only sends the first 5 chars of the SHA-1 hash).
 */
async function isPasswordBreached(password) {
  const sha1 = crypto.createHash('sha1').update(password).digest('hex').toUpperCase();
  const prefix = sha1.slice(0, 5);
  const suffix = sha1.slice(5);

  try {
    const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { 'Add-Padding': 'true' },
    //------TIMEOUT: 3 SECONDS-------//
      signal: AbortSignal.timeout(3000), 
    });

    if (!response.ok) return false; // Fail open

    const text = await response.text();
    const lines = text.split('\n');

    for (const line of lines) {
      const [hashSuffix, count] = line.split(':');
      if (hashSuffix === suffix && parseInt(count, 10) > 0) {
       //---PASSWORD BREACHED---//
        return true; 
      }
    }
    return false;
  } catch (error) {
    //--FAIL OPEN: HIBP API UNAVAILABLE--//
    console.warn('HIBP API unavailable, allowing registration.');
    return false;
  }
}

module.exports = { isPasswordBreached };