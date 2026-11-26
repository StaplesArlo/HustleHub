const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

console.log('Generating SSL Certificate for HustleHub+ Backend');
console.log('===================================================');

// Create SSL directory if it doesn't exist
const sslDir = path.join(__dirname, 'config', 'ssl');
if (!fs.existsSync(sslDir)) {
  fs.mkdirSync(sslDir, { recursive: true });
}

// Check if certificates already exist
const certPath = path.join(sslDir, 'cert.pem');
const keyPath = path.join(sslDir, 'key.pem');
const certExists = fs.existsSync(certPath) && fs.existsSync(keyPath);

if (certExists) {
  rl.question('SSL certificates already exist. Overwrite? (y/N) ', (answer) => {
    if (answer.toLowerCase() === 'y') {
      generateCertificate();
    } else {
      console.log('Keeping existing certificates');
      rl.close();
    }
  });
} else {
  generateCertificate();
}

function generateCertificate() {
  console.log('Generating new SSL certificate...');
  console.log(`Location: ${sslDir}`);
  
  const certFile = path.join(sslDir, 'cert.pem');
  const keyFile = path.join(sslDir, 'key.pem');
  
  const command = `openssl req -x509 -newkey rsa:2048 -keyout ${keyFile} -out ${certFile} -days 365 -nodes -subj "/C=US/ST=CA/L=San Francisco/O=HustleHub/CN=localhost"`;
  
  exec(command, (error, stdout, stderr) => {
    if (error) {
      console.error('Error generating SSL certificate:', error.message);
      console.error('Please ensure OpenSSL is installed on your system.');
      console.error('On macOS: brew install openssl');
      console.error('On Ubuntu: sudo apt-get install openssl');
      console.error('On Windows: Download from https://slproweb.com/products/Win32OpenSSL.html');
      process.exit(1);
    }
    
    console.log('SSL certificates generated successfully!');
    console.log(`Certificate: ${certFile}`);
    console.log(`Private Key: ${keyFile}`);
    console.log('You can now run the server with HTTPS enabled.');
    rl.close();
  });
}