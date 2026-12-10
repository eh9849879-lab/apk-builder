const forge = require('node-forge');

function generateKeystore({ alias = 'appkey', password, commonName = 'APK Builder App' }) {
  if (!password || password.length < 6) {
    throw new Error('Password must be at least 6 characters');
  }

  const keys = forge.pki.rsa.generateKeyPair(2048);
  const cert = forge.pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = '01' + Date.now().toString(16);
  cert.validity.notBefore = new Date();
  cert.validity.notAfter = new Date();
  cert.validity.notAfter.setFullYear(cert.validity.notBefore.getFullYear() + 25);

  const attrs = [
    { name: 'commonName', value: commonName },
    { name: 'organizationName', value: 'APK Builder' },
    { name: 'countryName', value: 'IN' }
  ];

  cert.setSubject(attrs);
  cert.setIssuer(attrs);
  cert.sign(keys.privateKey, forge.md.sha256.create());

  // 🔥 Sabse important: alias ko friendlyName extension ke roop me set karo
  cert.setExtensions([{
    name: 'friendlyName',
    value: alias
  }]);

  const p12Asn1 = forge.pkcs12.toPkcs12Asn1(
    keys.privateKey,
    [cert],
    password,
    { algorithm: '3des' }
  );
  const p12Der = forge.asn1.toDer(p12Asn1).getBytes();
  const p12Base64 = forge.util.encode64(p12Der);

  return {
    keystoreBase64: p12Base64,
    alias,
    storePassword: password,
    keyPassword: password,
  };
}

module.exports = { generateKeystore };
