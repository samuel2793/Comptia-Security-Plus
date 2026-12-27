import fs from "node:fs";
import path from "node:path";

const projectRoot = path.resolve(import.meta.dirname, "..");

const DOMAIN_DIRS = [
  { id: 1, dir: "Dominio 1: Conceptos generales de seguridad" },
  { id: 2, dir: "Dominio 2: Amenazas, vulnerabilidades y mitigaciones" },
  { id: 3, dir: "Dominio 3: Arquitectura de seguridad" },
  { id: 4, dir: "Dominio 4: Operaciones de seguridad" },
  { id: 5, dir: "Dominio 5: Gestión y supervisión del programa de seguridad" }
];

const STOPWORDS = new Set([
  "de", "la", "que", "el", "en", "y", "a", "los", "del", "se", "las", "por", "un", "para",
  "con", "no", "una", "su", "al", "lo", "como", "mas", "pero", "sus", "le", "ya", "o", "este",
  "si", "porque", "esta", "entre", "cuando", "muy", "sin", "sobre", "tambien", "me", "hasta",
  "hay", "donde", "quien", "desde", "todo", "nos", "durante", "todos", "uno", "les", "ni",
  "contra", "otros", "ese", "eso", "ante", "ellos", "e", "esto", "mi", "antes", "algunos",
  "unos", "yo", "otro", "otras", "otra", "cual", "sea", "poco", "ella", "estan", "estas",
  "es", "son", "fue", "ser", "ha", "han", "puede", "pueden", "debe", "deben", "mas", "menos",
  "solo", "sino", "cada", "cual", "cuales", "siguientes", "siguiente", "empresa", "organizacion",
  "usuario", "usuarios", "sistema", "sistemas", "equipo", "equipos", "datos", "informacion",
  "seguridad", "tipo", "tipos", "mejor", "opcion", "opciones", "respuesta", "correcta",
  "pregunta", "ejemplo", "caso", "escenario", "mediante", "traves", "hace", "hacer", "usa",
  "usar", "utiliza", "utilizar", "permite", "permiten", "ayuda", "ayudan", "forma", "manera",
  "dentro", "parte", "nivel", "mayor", "menor", "nuevo", "nueva", "nuevos", "nuevas", "mismo",
  "misma", "dos", "tres", "cuatro", "primero", "primera", "segundo", "segunda", "aqui", "alli",
  "asi", "bien", "mal", "siempre", "nunca", "ahora", "despues", "luego", "mientras", "aunque",
  "the", "and", "of", "to", "in", "for", "with", "on", "at", "by", "from", "as", "is", "are",
  "be", "an", "or", "that", "this", "which", "would", "most", "best", "should", "could", "have",
  "has", "had", "not", "their", "they", "it", "its", "can", "will", "into", "more", "than",
  "company", "organization", "security", "system", "data", "following", "used", "using"
]);

function normalize(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function tokenize(text) {
  return normalize(text)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3 && !STOPWORDS.has(token) && !/^\d+$/.test(token));
}

// High-precision CompTIA Security+ SY0-701 domain anchor rules (normalized, accent-free regexes)
const ANCHOR_RULES = {
  1: [
    // 1.1 Security controls
    [/\bcontrol(es)?\s+(tecnic|administrativ|de gestion|operativ|fisic)/i, 8],
    [/\bcontrol(es)?\s+(preventiv|detectiv|correctiv|disuasor|compensator|directiv)/i, 9],
    [/\b(technical|managerial|administrative|operational|physical)\s+control/i, 8],
    [/\b(preventive|detective|corrective|deterrent|compensating|directive)\s+control/i, 9],
    [/\b(disuasor|compensatori|directiv|detectiv|correctiv)\b/i, 5],
    [/\b(bolard|mantrap|esclusa|torniquete|jaula de faraday|faraday|cerca|valla|cerradura|guardia de seguridad|camaras?\s+de\s+seguridad|cctv|sensor(es)?\s+de\s+movimiento|control\s+de\s+acceso\s+fisic)\b/i, 6],
    // 1.2 Fundamental security concepts
    [/\btriada\s+cia\b|\bcia\s+triad\b/i, 9],
    [/\bno\s+repudio\b|\bnon-?repudiation\b/i, 8],
    [/\bconfidencialidad\b.*\bintegridad\b|\bintegridad\b.*\bdisponibilidad\b/i, 7],
    [/\b(aaa|contabilidad|accounting|trazabilidad)\b/i, 4],
    [/\bzero\s+trust\b|\bconfianza\s+cero\b/i, 7],
    [/\b(policy\s+engine|policy\s+administrator|policy\s+enforcement\s+point|\bpep\b|\bpdp\b|plano\s+de\s+control|control\s+plane|data\s+plane|plano\s+de\s+datos)\b/i, 8],
    [/\banalisis\s+de\s+brechas?\b|\bgap\s+analysis\b/i, 8],
    [/\b(honeypot|honeynet|honeyfile|honeytoken|senuelo|trampa|deception|engano)\b/i, 8],
    [/\bdefensa\s+en\s+profundidad\b|\bdefense\s+in\s+depth\b/i, 5],
    // 1.3 Change management
    [/\bgestion\s+de\s+cambios?\b|\bchange\s+management\b|\bchange\s+control\b/i, 10],
    [/\b(cab|change\s+advisory\s+board|junta\s+asesora\s+de\s+cambios|comite\s+de\s+cambios)\b/i, 10],
    [/\b(rollback|backout|plan\s+de\s+reversion|reversion|ventana\s+de\s+mantenimiento|maintenance\s+window|impact\s+analysis|analisis\s+de\s+impacto|solicitud\s+de\s+cambio)\b/i, 8],
    [/\b(procedimiento\s+operativo\s+estandar|\bsop\b|standard\s+operating\s+procedure)\b/i, 6],
    // 1.4 Cryptography
    [/\b(pki|infraestructura\s+de\s+clave\s+publica|autoridad\s+(de\s+)?certificaci|\bca\b|certificate\s+authority|\bcrl\b|\bocsp\b|\bcsr\b|x\.?509|certificado\s+(digital|ssl|tls|autofirmado|comodin|wildcard)|clave\s+publica|clave\s+privada|key\s+escrow|deposito\s+de\s+claves|key\s+exchange|intercambio\s+de\s+claves)\b/i, 8],
    [/\b(aes|des|3des|rsa|ecc|ecdsa|ed25519|diffie-?hellman|\bdhe?\b|ecdhe|chacha20|blowfish|twofish|rc4|sha-?256|sha-?512|sha-?1|sha-?3|md5|hmac|pbkdf2|bcrypt|scrypt|argon2)\b/i, 7],
    [/\b(criptograf|cifrado\s+(simetric|asimetric|homomorf|debil|inseguro)|symmetric\s+encrypt|asymmetric\s+encrypt|primitiva\s+criptografica|firma\s+digital|digital\s+signature|esteganografia|steganography|blockchain|ofuscacion|obfuscation|salting|\bsalt\b|pepper|estiramiento\s+de\s+claves|key\s+stretching|perfect\s+forward\s+secrecy|\bpfs\b|quantum|poscuantic|post-?quantum)\b/i, 9],
    [/\b(tokenizacion|tokenization|enmascaramiento|masking)\b/i, 6],
    [/\b(tpm|hsm|secure\s+enclave|modulo\s+de\s+plataforma\s+segura|modulo\s+de\s+seguridad\s+de\s+hardware)\b/i, 7]
  ],
  2: [
    // 2.1 Threat actors & motivations
    [/\b(actor(es)?\s+de\s+amenaza|threat\s+actor|estado-?nacion|nation-?state|\bapt\b|hacktivist|script\s+kiddie|amenaza\s+interna|insider\s+threat|insider\s+malicios|crimen\s+organizado|organized\s+crime|shadow\s+it|competidor)\b/i, 9],
    [/\bmotivaci(on|ones)\b.*\b(espionaje|financiera|politica|ideologic|revenge|venganza|disrupcion|interrupcion)\b/i, 7],
    // 2.2 Threat vectors & attack surfaces
    [/\b(vector(es)?\s+de\s+(ataque|amenaza)|superficie\s+de\s+ataque|attack\s+surface|ingenieria\s+social|social\s+engineering)\b/i, 8],
    [/\b(phishing|vishing|smishing|spear\s*phishing|whaling|bec|business\s+email\s+compromise|pretexting|watering\s+hole|typosquatting|brand\s+impersonation|suplantacion\s+de\s+marca|tailgating|piggybacking|dumpster\s+diving|shoulder\s+surfing|usb\s+drop|baiting|impersonation)\b/i, 8],
    [/\b(cadena\s+de\s+suministro|supply\s+chain)\b/i, 7],
    // 2.3 Vulnerabilities
    [/\b(sql\s*injection|sqli|inyeccion\s+sql|\bxss\b|cross-?site\s+scripting|\bcsrf\b|cross-?site\s+request\s+forgery|ssrf|command\s+injection|inyeccion\s+de\s+comandos|xml\s+injection|directory\s+traversal|path\s+traversal|buffer\s+overflow|desbordamiento\s+de\s+bufer|integer\s+overflow|race\s+condition|condicion\s+de\s+carrera|toctou|time-?of-?check|zero-?day|dia\s+cero|memory\s+injection|dll\s+injection|insecure\s+direct\s+object|\bidor\b|jailbreak|rooting|sideloading)\b/i, 9],
    [/\b(eol|eosl|end-?of-?life|end-?of-?support|fin\s+de\s+vida|fin\s+de\s+soporte|credenciales\s+por\s+defecto|default\s+credentials|configuracion\s+por\s+defecto|hardware\s+vulnerabilit|firmware\s+vulnerabilit|open\s+permission)\b/i, 6],
    // 2.4 Malicious activity & indicators
    [/\b(ransomware|troyan|trojan|gusano|worm|rootkit|keylogger|spyware|adware|virus|bomba\s+logica|logic\s+bomb|botnet|rat\b|remote\s+access\s+trojan|fileless|sin\s+archivos|cryptojacking|bloatware|malware|puerta\s+trasera|backdoor|dropper|loader|payload)\b/i, 8],
    [/\b(ddos|dos\b|denegacion\s+de\s+servicio|amplification|reflection|smurf|ping\s+of\s+death|syn\s+flood|dns\s+poisoning|cache\s+poisoning|arp\s+(spoofing|poisoning)|mac\s+flooding|on-?path|man-?in-?the-?middle|\bmitm\b|replay\s+attack|ataque\s+de\s+repeticion|downgrade\s+attack|pass-?the-?hash|kerberoasting|golden\s+ticket|silver\s+ticket|evil\s+twin|deauth|bluejacking|bluesnarfing|jamming|rfid\s+cloning)\b/i, 9],
    [/\b(fuerza\s+bruta|brute[-\s]+force|diccionario|dictionary\s+attack|password\s+spraying|pulverizacion\s+de\s+contrasenas|credential\s+stuffing|relleno\s+de\s+credenciales|rainbow\s+table|tablas?\s+arco\s+iris|spraying)\b/i, 8],
    [/\b(imposible\s+travel|viaje\s+imposible|bloqueo\s+de\s+cuentas|account\s+lockout|consumo\s+anomalo|concurrent\s+session|missing\s+logs|lateral\s+movement|movimiento\s+lateral|exfiltracion\s+de\s+datos|escalada\s+de\s+privilegios|privilege\s+escalation|persistencia)\b/i, 6],
    // 2.5 Mitigation techniques
    [/\b(tecnicas?\s+de\s+mitigacion|mitigation\s+technique|desmantelamiento|decommission|allowlist|blocklist|lista\s+(blanca|negra|de\s+permitidos|de\s+bloqueados)|aislamiento|isolation|sandboxing|desactivar\s+servicios|parcheo|patching)\b/i, 5]
  ],
  3: [
    // 3.1 Architecture models
    [/\b(iaas|paas|saas|xaas|modelo\s+de\s+responsabilidad\s+compartida|shared\s+responsibility|nube\s+publica|nube\s+privada|nube\s+hibrida|multicloud|multi-?cloud|on-?premises|serverless|sin\s+servidor|microservicios|microservices|contenedores?|docker|kubernetes|k8s|iac|infrastructure\s+as\s+code|infraestructura\s+como\s+codigo|terraform|sdn|software-?defined\s+network|sase|sse|casb)\b/i, 9],
    [/\b(iot|ics|scada|ot\b|tecnologia\s+operativa|rtos|sistema\s+operativo\s+en\s+tiempo\s+real|sistema\s+embebido|embedded\s+system|plc|air-?gap|aislado\s+de\s+red|centralized|decentralized|federated|arquitectura\s+de\s+seguridad|vpc|virtual\s+private\s+cloud|nube\s+comunitaria|transporte\s+seguro)\b/i, 10],
    // 3.2 Enterprise infrastructure
    [/\b(dmz|zona\s+desmilitarizada|subred\s+perimetral|screened\s+subnet|ngfw|waf|web\s+application\s+firewall|utm|unified\s+threat|proxy\s+(inverso|directo|transparente)|reverse\s+proxy|forward\s+proxy|jump\s+(server|box|host)|bastion|servidor\s+salto|nac|802\.1x|network\s+access\s+control|vpn|ipsec|wireguard|split\s+tunnel|full\s+tunnel|concentrador\s+vpn|sd-?wan|ids|ips|inline|tap|span\s+port|port\s+mirroring|nat|pat|load\s+balancer|balanceador\s+de\s+carga|vlan|segmentacion\s+de\s+red|microsegmentacion|port\s+security|bpdu\s+guard|dhcp\s+snooping|acl)\b/i, 8],
    [/\b(firewall|cortafuegos|enrutador|router|switch|conmutador|gateway|puerta\s+de\s+enlace|cableado|topologia|arquitectura\s+de\s+red|inline\s+vs\s+passive|fail-?open|fail-?closed)\b/i, 5],
    // 3.3 Data protection
    [/\b(clasificacion\s+de\s+datos|data\s+classification|pii|phi|pci\b|datos\s+en\s+reposo|data\s+at\s+rest|datos\s+en\s+transito|data\s+in\s+transit|datos\s+en\s+uso|data\s+in\s+use|soberania\s+de\s+datos|data\s+sovereignty|ubicacion\s+geografica|geolocation|dlp|prevencion\s+de\s+perdida\s+de\s+datos|data\s+loss\s+prevention|cifrado\s+de\s+disco\s+completo|fde|bitlocker|filevault|cifrado\s+de\s+particion|cifrado\s+de\s+volumen|cifrado\s+de\s+columna|tde|drm|digital\s+rights|etiquetado\s+de\s+datos|watermark|marca\s+de\s+agua)\b/i, 8],
    // 3.4 Resilience and recovery
    [/\b(alta\s+disponibilidad|high\s+availability|\bha\b|failover|conmutacion\s+por\s+error|clustering|cluste?r|raid\s*[0156]|raid\s*10|load\s+balanc|activo-?activo|active-?active|activo-?pasivo|active-?passive|punto\s+unico\s+de\s+fallo|single\s+point\s+of\s+failure|spof|redundancia|tolerancia\s+a\s+fallos|fault\s+tolerance|diversidad\s+geografica|multi-?region)\b/i, 9],
    [/\b(backup|copia(s)?\s+de\s+seguridad|estrategia\s+de\s+copias|frecuencia\s+de\s+copias|incremental|diferencial|differential|completo|full\s+backup|snapshot|instantanea|inmutable|offsite|regla\s+3-?2-?1|cold\s+site|warm\s+site|hot\s+site|sitio\s+(frio|tibio|caliente)|ups|sai|generador|generator|pdu|rpo|rto|mtbf|mttr|prueba\s+(paralela|tabletop|de\s+simulacion|de\s+restauracion)|recuperacion\s+ante\s+desastres|disaster\s+recovery|continuidad\s+de\s+negocio|bcp|plan\s+de\s+continuidad)\b/i, 10]
  ],
  4: [
    // 4.1 Computing resources security
    [/\b(hardening|endurecimiento|linea\s+base|baseline|configuracion\s+segura|cis\s+benchmark|mdm|uem|mam|byod|cope|cyod|containerization|geofencing|geovallado|remote\s+wipe|borrado\s+remoto|full\s+device\s+encryption)\b/i, 8],
    [/\b(wpa3|wpa2|wep|radius|tacacs\+?|eap|peap|802\.1x|portal\s+cautivo|captive\s+portal|psk|sae|tkip|ccmp|ssh|sftp|ftps|https|tls|ldaps|snmpv3|dnssec|doh|dot|srtp|telnet|ftp|http\b|snmpv1|snmpv2|puerto\s+\d+|port\s+\d+)\b/i, 7],
    // 4.2 Asset management
    [/\b(gestion\s+de\s+activos|asset\s+management|inventario|ciclo\s+de\s+vida|lifecycle|saneamiento|sanitization|desmagnetizacion|degauss|purga|purge|trituracion|shredding|destruccion\s+fisica|pulverizacion|incineracion|clear|crypto-?erase|borrado\s+criptografico|certificado\s+de\s+destruccion|asignacion\s+de\s+activos|etiquetado\s+de\s+activos)\b/i, 9],
    // 4.3 Vulnerability management
    [/\b(gestion\s+de\s+vulnerabilidades|vulnerability\s+(management|scan|scanner|scanning)|nessus|openvas|qualys|cvss|cve|cwe|escaneo\s+(autenticado|no\s+autenticado|con\s+credenciales|sin\s+credenciales)|credentialed\s+scan|falso\s+positivo|false\s+positive|falso\s+negativo|false\s+negative|bug\s+bounty|sast|dast|sca|analisis\s+estatico|analisis\s+dinamico|priorizacion\s+de\s+parches|zero-?day\s+remediation|mitigacion\s+y\s+remediacion)\b/i, 9],
    // 4.4 Alerting and monitoring
    [/\b(siem|soar|edr|xdr|ndr|fim|file\s+integrity\s+monitoring|syslog|snmp\s+trap|netflow|sflow|monitoreo|monitorizacion|correlacion\s+de\s+eventos|alerta|alerting|dashboard|panel\s+de\s+control|ueba|sensor|agente\s+de\s+monitoreo|log\s+aggregation|agregacion\s+de\s+registros|observabilidad|soc\b|security\s+operations\s+center)\b/i, 9],
    // 4.5 Enterprise security capabilities
    [/\b(spf|dkim|dmarc|dns\s+filtering|filtrado\s+dns|sinkhole|url\s+filtering|content\s+filtering|email\s+gateway|seguridad\s+de\s+correo|firewall\s+de\s+aplicaciones|casb|swg|secure\s+web\s+gateway|sandbox|detonacion|aislamiento\s+de\s+navegador|browser\s+isolation)\b/i, 7],
    // 4.6 IAM
    [/\b(iam|identidad\s+y\s+acceso|identity\s+and\s+access|mfa|2fa|autenticacion\s+multifactor|totp|hotp|fido2?|webauthn|biometri|sso|single\s+sign-?on|inicio\s+de\s+sesion\s+unico|federacion|federation|saml|oidc|openid\s+connect|oauth|kerberos|ldap|active\s+directory|ntlm|rbac|abac|mac\b|dac\b|pam\b|privileged\s+access|just-?in-?time|jit\b|minimo\s+privilegio|least\s+privilege|separacion\s+de\s+funciones|segregation\s+of\s+duties|cuentas?\s+de\s+servicio|service\s+account|aprovisionamiento|desaprovisionamiento|deprovisioning|recertificacion|revision\s+de\s+accesos|access\s+review|directorio|modelo\s+de\s+autorizacion|modelo\s+de\s+control\s+de\s+acceso)\b/i, 9],
    // 4.7 Automation and orchestration
    [/\b(automatizacion|automation|orquestacion|orchestration|playbook|runbook|ci\/cd|integracion\s+continua|despliegue\s+continuo|api\b|webhook|scripting|python|powershell|ansible|puppet|chef|guardrails)\b/i, 8],
    // 4.8 Incident response
    [/\b(respuesta\s+a\s+incidentes|incident\s+response|contencion|containment|erradicacion|eradication|lecciones\s+aprendidas|lessons\s+learned|post-?mortem|forense\s+digital|digital\s+forensics|orden\s+de\s+volatilidad|order\s+of\s+volatility|cadena\s+de\s+custodia|chain\s+of\s+custody|legal\s+hold|retencion\s+legal|e-?discovery|imagen\s+forense|bit-?stream|hash\s+de\s+evidencia|write\s+blocker|bloqueador\s+de\s+escritura|csirt|cert\b|simulacro\s+de\s+incidentes|tabletop\s+exercise|preparacion.*deteccion|deteccion.*analisis)\b/i, 9],
    // 4.9 Data sources for investigation
    [/\b(pcap|wireshark|tcpdump|captura\s+de\s+paquetes|packet\s+capture|metadatos|metadata|packet\s+sniff|log\s+de\s+firewall|firewall\s+log|event\s+viewer|visor\s+de\s+eventos|windows\s+event|syslog|registro\s+de\s+auditoria|audit\s+log|osint|whois|nslookup|dig\b|netstat|ioc\b|indicador(es)?\s+de\s+compromiso|threat\s+hunting|caza\s+de\s+amenazas|inteligencia\s+de\s+amenazas|threat\s+intelligence|stix|taxii|misp|feed)\b/i, 8]
  ],
  5: [
    // 5.1 Governance
    [/\b(gobernanza|governance|grc\b|politica\s+de\s+seguridad|security\s+policy|aup\b|politica\s+de\s+uso\s+aceptable|acceptable\s+use|estandar|standard|procedimiento|procedure|directriz|directrices|guideline|roles\s+y\s+responsabilidades|propietario\s+de\s+datos|data\s+owner|custodio\s+de\s+datos|data\s+custodian|dpo\b|delegado\s+de\s+proteccion|ciso|junta\s+directiva|board\s+of\s+directors|comite\s+de\s+seguridad|steering\s+committee|alineacion\s+con\s+el\s+negocio|retencion\s+de\s+datos|data\s+retention|marco\s+de\s+gobernanza)\b/i, 8],
    // 5.2 Risk management
    [/\b(gestion\s+de\s+riesgos|risk\s+management|analisis\s+(cualitativo|cuantitativo)|qualitative|quantitative|\bsle\b|\baro\b|\bale\b|\bef\b|\bav\b|asset\s+value|exposure\s+factor|single\s+loss\s+expectancy|annualized\s+rate\s+of\s+occurrence|annualized\s+loss\s+expectancy|expectativa\s+de\s+perdida|registro\s+de\s+riesgos|risk\s+register|matriz\s+de\s+riesgos|apetito\s+de\s+riesgo|risk\s+appetite|tolerancia\s+al\s+riesgo|risk\s+tolerance|riesgo\s+residual|riesgo\s+inherente|transferencia\s+de\s+riesgo|risk\s+transfer|aceptacion\s+de\s+riesgo|risk\s+acceptance|evitacion\s+de\s+riesgo|risk\s+avoidance|seguro\s+cibernetico|cyber\s+insurance|bia\b|business\s+impact\s+analysis|analisis\s+de\s+impacto\s+al\s+negocio|evaluacion\s+de\s+riesgos|risk\s+assessment|mapa\s+de\s+calor|heat\s+map)\b/i, 10],
    // 5.3 Third-party risk
    [/\b(riesgo(s)?\s+de\s+terceros|third-?party\s+risk|proveedor(es)?|vendor|due\s+diligence|diligencia\s+debida|due\s+care|cuestionario\s+de\s+seguridad|right\s+to\s+audit|derecho\s+de\s+auditoria|\bnda\b|acuerdo\s+de\s+confidencialidad|\bsla\b|acuerdo\s+de\s+nivel\s+de\s+servicio|\bmou\b|memorando\s+de\s+entendimiento|\bmsa\b|master\s+service\s+agreement|\bsow\b|statement\s+of\s+work|\bisa\b|interconnection\s+security|\bbpa\b|business\s+partner\s+agreement|\bmoa\b|subcontratist|conflict\s+of\s+interest|offboarding\s+de\s+proveedor|evaluacion\s+de\s+proveedores)\b/i, 10],
    // 5.4 Compliance
    [/\b(cumplimiento|compliance|gdpr|rgpd|hipaa|pci-?dss|sox\b|sarbanes|ccpa|ferpa|fisma|iso\s*27001|iso\s*27701|nist\s+(csf|rmf|800-?53|800-?171)|privacidad|privacy|sujeto\s+de\s+datos|data\s+subject|consentimiento|derecho\s+al\s+olvido|notificacion\s+de\s+brecha|breach\s+notification|sanciones|multas|regulatorio|regulatory|marco\s+normativo|ley\s+de\s+proteccion\s+de\s+datos|dpa\b|contrato\s+de\s+encargado)\b/i, 9],
    // 5.5 Audits and assessments
    [/\b(auditoria|audit(s|or|ing)?|atestacion|attestation|soc\s*2|soc\s*1|tipo\s+i\b|tipo\s+ii\b|type\s+1|type\s+2|caja\s+(blanca|negra|gris)|white\s+box|black\s+box|gray\s+box|grey\s+box|known\s+environment|unknown\s+environment|partially\s+known|penetration\s+test|prueba\s+de\s+penetracion|pentest|red\s+team|blue\s+team|purple\s+team|rules\s+of\s+engagement|reglas\s+de\s+compromiso|reconocimiento\s+(pasivo|activo)|passive\s+reconnaissance|active\s+reconnaissance|alcance\s+de\s+(la\s+)?auditoria|auditor\s+interno|auditor\s+externo|independencia\s+del\s+auditor|auto-?evaluacion|self-?assessment|evaluacion\s+de\s+cumplimiento)\b/i, 10],
    // 5.6 Security awareness
    [/\b(concienciacion|awareness|formacion\s+en\s+seguridad|security\s+training|capacitacion|simulacion\s+de\s+phishing|phishing\s+campaign|campana\s+de\s+phishing|entrenamiento\s+basado\s+en\s+roles|role-?based\s+training|cultura\s+de\s+seguridad|security\s+culture|tasa\s+de\s+clics|click\s+rate|metricas\s+de\s+concienciacion|informar\s+incidentes|anomalias\s+de\s+usuario|politica\s+de\s+escritorio\s+limpio|clean\s+desk|educacion\s+continua)\b/i, 10]
  ]
};

function buildTfIdfModel() {
  const docTokenCounts = DOMAIN_DIRS.map(({ id, dir }) => {
    const fullDir = path.join(projectRoot, dir);
    const files = fs.readdirSync(fullDir).filter((f) => f.endsWith(".md")).sort();
    const counts = new Map();
    let total = 0;
    for (const file of files) {
      const content = fs.readFileSync(path.join(fullDir, file), "utf8");
      for (const token of tokenize(content)) {
        counts.set(token, (counts.get(token) || 0) + 1);
        total += 1;
      }
    }
    return { id, counts, total };
  });

  // Document frequency across the 5 domains
  const df = new Map();
  for (const doc of docTokenCounts) {
    for (const token of doc.counts.keys()) {
      df.set(token, (df.get(token) || 0) + 1);
    }
  }

  // Normalized TF-IDF weights per domain
  const weights = new Map();
  for (const doc of docTokenCounts) {
    const map = new Map();
    let normSq = 0;
    for (const [token, count] of doc.counts.entries()) {
      const tf = Math.log1p(count) / Math.log1p(doc.total);
      const idf = Math.log((DOMAIN_DIRS.length + 1) / ((df.get(token) || 1) + 0.5)) + 0.6;
      const w = tf * idf;
      map.set(token, w);
      normSq += w * w;
    }
    const norm = Math.sqrt(normSq) || 1;
    for (const [token, w] of map.entries()) {
      map.set(token, w / norm);
    }
    weights.set(doc.id, map);
  }

  return weights;
}

function classifyQuestion(question, tfidfModel) {
  const qText = normalize(question.pregunta || question.enunciado || "");
  const eText = normalize(question.explicacion || "");
  const oText = normalize((question.opciones || question.respuestas || []).join(" "));
  const correctIdx = Number.isInteger(question.respuesta)
    ? question.respuesta
    : Number.isInteger(question.correcta)
      ? question.correcta
      : -1;
  const correctOpt = correctIdx >= 0
    ? normalize((question.opciones || question.respuestas || [])[correctIdx] || "")
    : "";

  const scores = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

  // 1. Anchor rules (highest weight on question + correct option + explanation)
  for (const domainId of [1, 2, 3, 4, 5]) {
    let anchorScore = 0;
    for (const [regex, weight] of ANCHOR_RULES[domainId]) {
      if (regex.test(qText)) anchorScore += weight * 1.4;
      if (correctOpt && regex.test(correctOpt)) anchorScore += weight * 1.1;
      if (eText && regex.test(eText)) anchorScore += weight * 1.0;
      if (oText && regex.test(oText)) anchorScore += weight * 0.25;
    }
    scores[domainId] += anchorScore;
  }

  // 2. TF-IDF similarity against official Spanish domain markdown corpus
  const tokens = [
    ...tokenize(qText),
    ...tokenize(qText),
    ...tokenize(eText),
    ...tokenize(correctOpt)
  ];
  const tokenFreq = new Map();
  for (const t of tokens) tokenFreq.set(t, (tokenFreq.get(t) || 0) + 1);

  for (const domainId of [1, 2, 3, 4, 5]) {
    const model = tfidfModel.get(domainId);
    let sim = 0;
    for (const [t, c] of tokenFreq.entries()) {
      const w = model.get(t);
      if (w) sim += w * Math.log1p(c);
    }
    scores[domainId] += sim * 18;
  }

  // Pick domain with highest score (break ties toward Domain 4, then 2, 5, 3, 1 per SY0-701 weight)
  const order = [4, 2, 5, 3, 1];
  let best = order[0];
  let bestScore = -Infinity;
  for (const d of order) {
    if (scores[d] > bestScore) {
      bestScore = scores[d];
      best = d;
    }
  }
  return best;
}

const tfidfModel = buildTfIdfModel();
const manifest = JSON.parse(fs.readFileSync(path.join(projectRoot, "tests/manifest.json"), "utf8"));
const batteriesMap = {};
const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
const samples = { 1: [], 2: [], 3: [], 4: [], 5: [] };
let total = 0;

for (const group of manifest.grupos || []) {
  for (const file of group.baterias || []) {
    const raw = JSON.parse(fs.readFileSync(path.join(projectRoot, file), "utf8"));
    const domains = raw.preguntas.map((q) => {
      let d = null;
      const explicit = q.dominio ?? q.domain ?? q.dominioId ?? q.domainId;
      if (Number.isInteger(explicit) && explicit >= 1 && explicit <= 5) {
        d = explicit;
      } else if (typeof explicit === "string") {
        const m = explicit.match(/^[dD]?o?m?i?n?i?o?-?\s*([1-5])$/);
        if (m) d = Number(m[1]);
      }
      if (!d) d = classifyQuestion(q, tfidfModel);
      counts[d] += 1;
      total += 1;
      if (samples[d].length < 5 && (total % 17 === 0 || samples[d].length < 2)) {
        samples[d].push(q.pregunta.slice(0, 120));
      }
      return d;
    });
    batteriesMap[file] = domains;
  }
}

const output = {
  version: 1,
  generatedBy: "scripts/classify-test-domains.mjs",
  totalQuestions: total,
  counts: {
    "dominio-1": counts[1],
    "dominio-2": counts[2],
    "dominio-3": counts[3],
    "dominio-4": counts[4],
    "dominio-5": counts[5]
  },
  batteries: batteriesMap
};

const outPath = path.join(projectRoot, "tests/domain-index.json");
fs.writeFileSync(outPath, JSON.stringify(output, null, 2) + "\n", "utf8");

console.log(`Classified ${total} questions across ${Object.keys(batteriesMap).length} batteries -> tests/domain-index.json`);
const official = { 1: 12, 2: 22, 3: 18, 4: 28, 5: 20 };
for (const d of [1, 2, 3, 4, 5]) {
  const pct = ((counts[d] / total) * 100).toFixed(1);
  console.log(`  Dominio ${d}: ${String(counts[d]).padStart(4)} (${pct.padStart(4)}%)  [SY0-701 oficial: ${official[d]}%]`);
}
if (process.argv.includes("--samples")) {
  for (const d of [1, 2, 3, 4, 5]) {
    console.log(`\n--- Samples Dominio ${d} ---`);
    for (const s of samples[d]) console.log("  •", s);
  }
}
