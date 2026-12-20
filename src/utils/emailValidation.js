import { getApiBaseUrl } from './apiBase';

const EMAIL_REGEX = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  '10minutemail.com', '10minutemail.net', '10minutemail.org', '10minutemail.co.uk',
  '10minutesmail.com', '10minmail.com', '10mail.org', '20minutemail.com', '20email.eu',
  '33mail.com', 'agedmail.com', 'anonbox.net', 'anonymbox.com', 'armyspy.com',
  'binkmail.com', 'bobmail.info', 'brefmail.com', 'bugmenot.com', 'burnermail.io',
  'byom.de', 'chammy.info', 'clrmail.com', 'cool.fr.nf', 'courriel.fr.nf',
  'crazymailing.com', 'cuvox.de', 'dayrep.com', 'deadaddress.com', 'despam.it',
  'devnullmail.com', 'discard.email', 'discardmail.com', 'discardmail.de',
  'disposable.com', 'disposableaddress.com', 'disposableemailaddresses.com',
  'disposableinbox.com', 'dispose.it', 'disposeamail.com', 'disposemail.com',
  'dispostable.com', 'dodgeit.com', 'dodgit.com', 'dropmail.me', 'dumpmail.de',
  'dumpyemail.com', 'easytrashmail.com', 'einrot.com', 'email60.com', 'emailfake.com',
  'emailias.com', 'emailnator.com', 'emailondeck.com', 'emailproxsy.com',
  'emailsensei.com', 'emailtemporanea.com', 'emailtemporanea.net', 'emailtemporar.ro',
  'emailtemporario.com.br', 'emailtmp.com', 'emailwarden.com', 'ephemail.net',
  'etranquil.com', 'etranquil.net', 'etranquil.org', 'explodemail.com',
  'fake-box.com', 'fake-mail.cf', 'fake-mail.ga', 'fake-mail.ml', 'fakeinbox.com',
  'fakemail.fr', 'fakemail.net', 'fakemailgenerator.com', 'filzmail.com', 'fleckens.hu',
  'fr33mail.info', 'frapmail.com', 'garliclife.com', 'get1mail.com', 'get2mail.fr',
  'getairmail.com', 'getmails.eu', 'getnada.com', 'getonemail.com', 'getonemail.net',
  'gmailnator.com', 'grr.la', 'guerillamail.biz', 'guerillamail.com', 'guerillamail.de',
  'guerillamail.info', 'guerillamail.net', 'guerillamail.org', 'guerrillamail.biz',
  'guerrillamail.com', 'guerrillamail.de', 'guerrillamail.info', 'guerrillamail.net',
  'guerrillamail.org', 'guerrillamailblock.com', 'gustr.com', 'harakirimail.com',
  'hatespam.org', 'hidemail.de', 'hmamail.com', 'ieatspam.eu', 'ieatspam.info',
  'imails.info', 'inboxalias.com', 'inboxbear.com', 'inboxclean.com', 'inboxkitten.com',
  'incognitomail.com', 'incognitomail.net', 'incognitomail.org', 'instant-mail.de',
  'jetable.com', 'jetable.fr.nf', 'jetable.net', 'jetable.org', 'jourrapide.com',
  'kasmail.com', 'keepmymail.com', 'killmail.com', 'killmail.net', 'klassmaster.com',
  'koszmail.pl', 'kurzepost.de', 'letthemeatspam.com', 'linshiyouxiang.net',
  'litedrop.com', 'luxusmail.org', 'mail-temporaire.fr', 'mail.by', 'mail.gw',
  'mail.tm', 'mailbidon.com', 'mailblocks.com', 'mailcatch.com', 'maildrop.cc',
  'maileater.com', 'mailexpire.com', 'mailforspam.com', 'mailfreeonline.com',
  'mailguard.me', 'mailin8r.com', 'mailinater.com', 'mailinator.com', 'mailinator.net',
  'mailinator.org', 'mailinator2.com', 'mailincubator.com', 'mailme.lv', 'mailme24.com',
  'mailmetrash.com', 'mailmoat.com', 'mailnesia.com', 'mailnull.com', 'mailsac.com',
  'mailscrap.com', 'mailshell.com', 'mailsiphon.com', 'mailtemp.info', 'mailtothis.com',
  'mailtrash.net', 'mailzilla.com', 'mega.zik.dj', 'meltmail.com', 'mierdamail.com',
  'mintemail.com', 'minuteinbox.com', 'moakt.cc', 'moakt.co', 'moakt.com',
  'mohmal.com', 'mohmal.im', 'mohmal.in', 'mohmal.tech', 'moncourrier.fr.nf',
  'monemail.fr.nf', 'monmail.fr.nf', 'mt2009.com', 'mt2014.com', 'mycleaninbox.net',
  'mytemp.email', 'mytempemail.com', 'mytempmail.com', 'mytrashmail.com',
  'nada.email', 'nada.ltd', 'neomailbox.com', 'nervmich.net', 'nervtmich.net',
  'netmails.com', 'netmails.net', 'neverbox.com', 'nomail.pw', 'nomail.xl.cx',
  'nomail2me.com', 'nomorespamemails.com', 'nospam.ze.tc', 'nospam4.us',
  'nospamfor.us', 'nospammail.net', 'nowmymail.com', 'objectmail.com',
  'one-time.email', 'oneoffemail.com', 'onewaymail.com', 'otherinbox.com',
  'pookmail.com', 'proxymail.eu', 'quickinbox.com', 'rcpt.at', 'reallymymail.com',
  'rejectmail.com', 'rhyta.com', 'rppkn.com', 'rtrtr.com', 'safe-mail.net',
  'safetymail.info', 'selfdestructingmail.com', 'sendspamhere.com', 'sharklasers.com',
  'shiftmail.com', 'shitmail.me', 'shitmail.org', 'shortmail.net', 'slopsbox.com',
  'smailpro.com', 'smashmail.de', 'sneakemail.com', 'snkmail.com', 'sofort-mail.de',
  'sogetthis.com', 'spam.la', 'spam.su', 'spam4.me', 'spamavert.com', 'spambob.com',
  'spambog.com', 'spambog.de', 'spambog.ru', 'spambox.info', 'spambox.us',
  'spamcannon.com', 'spamex.com', 'spamfree24.com', 'spamfree24.org', 'spamgoes.in',
  'spamgourmet.com', 'spamherelots.com', 'spamhole.com', 'spamify.com',
  'spaml.com', 'spammotel.com', 'spamobox.com', 'spamoff.de', 'spamspot.com',
  'speed.1s.fr', 'spoofmail.de', 'superrito.com', 'tafmail.com', 'teleworm.com',
  'teleworm.us', 'temp-mail.com', 'temp-mail.de', 'temp-mail.io', 'temp-mail.org',
  'temp-mail.ru', 'tempail.com', 'tempalias.com', 'tempemail.biz', 'tempemail.co.za',
  'tempemail.com', 'tempemail.net', 'tempinbox.co.uk', 'tempinbox.com',
  'tempmail.co', 'tempmail.de', 'tempmail.eu', 'tempmail.it', 'tempmail.net',
  'tempmail.org', 'tempmail.plus', 'tempmail.us', 'tempmail2.com',
  'tempmailaddress.com', 'tempmailer.com', 'tempmailer.de', 'tempmailo.com',
  'tempomail.fr', 'temporarioemail.com.br', 'temporaryemail.net', 'temporaryemail.us',
  'temporaryforwarding.com', 'temporaryinbox.com', 'temporarymailaddress.com',
  'tempr.email', 'thisisnotmyrealemail.com', 'throwawayemailaddress.com',
  'throwawaymail.com', 'tmail.ws', 'tmailinator.com', 'tmpmail.net', 'tmpmail.org',
  'tradermail.info', 'trash-mail.at', 'trash-mail.com', 'trash-mail.de',
  'trashdevil.com', 'trashemail.de', 'trashmail.at', 'trashmail.com', 'trashmail.de',
  'trashmail.me', 'trashmail.net', 'trashmail.org', 'trashmail.ws', 'trashmailer.com',
  'trashymail.com', 'trashymail.net', 'venompen.com', 'veryrealemail.com',
  'wegwerfadresse.de', 'wegwerfemail.com', 'wegwerfemail.de', 'wegwerfmail.de',
  'wegwerfmail.info', 'wegwerfmail.net', 'wegwerfmail.org', 'wh4f.org', 'whyspam.me',
  'willselfdestruct.com', 'wuzup.net', 'wuzupmail.net', 'xmaily.com', 'xoxy.net',
  'yopmail.com', 'yopmail.fr', 'yopmail.net', 'zehnminuten.de', 'zehnminutenmail.de',
  'zippymail.info',
]);

const RESERVED_TEST_DOMAINS = new Set([
  'example.com', 'example.net', 'example.org', 'test.com', 'test.in', 'invalid', 'localhost',
]);

const DISPOSABLE_KEYWORD_PATTERN =
  /(?:^|\.|-)(?:tempmail|temp-mail|tempemail|tempinbox|10minutemail|10minmail|20minutemail|guerrillamail|guerillamail|mailinator|yopmail|throwaway|trashmail|trash-mail|fakeinbox|fakemail|burnermail|disposable|spambog|emailnator|gmailnator|tmpmail|minuteinbox)(?:\.|$|-)/i;

function matchesDomainOrSubdomain(domain, domainSet) {
  if (!domain) return false;
  if (domainSet.has(domain)) return true;
  const parts = domain.split('.');
  for (let i = 1; i < parts.length - 1; i += 1) {
    if (domainSet.has(parts.slice(i).join('.'))) return true;
  }
  return false;
}

export function validateRealEmailLocal(rawEmail) {
  const normalizedEmail = String(rawEmail || '').trim().toLowerCase();
  if (!normalizedEmail || normalizedEmail.length > 254 || !EMAIL_REGEX.test(normalizedEmail)) {
    return {
      valid: false,
      code: 'INVALID_EMAIL',
      message: 'Please enter a valid email address.',
      normalizedEmail,
    };
  }

  const domain = normalizedEmail.slice(normalizedEmail.lastIndexOf('@') + 1);
  if (
    !domain ||
    domain.includes('..') ||
    matchesDomainOrSubdomain(domain, RESERVED_TEST_DOMAINS) ||
    matchesDomainOrSubdomain(domain, DISPOSABLE_EMAIL_DOMAINS) ||
    DISPOSABLE_KEYWORD_PATTERN.test(domain)
  ) {
    return {
      valid: false,
      code: 'DISPOSABLE_EMAIL',
      message:
        'Temporary or disposable email addresses (Temp Mail) are not allowed. Please sign up with a real email (e.g. Gmail, Outlook, Yahoo).',
      normalizedEmail,
    };
  }

  return { valid: true, code: 'OK', message: '', normalizedEmail };
}

export async function verifyRealEmailBeforeSignup(rawEmail) {
  const localCheck = validateRealEmailLocal(rawEmail);
  if (!localCheck.valid) return localCheck;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`${getApiBaseUrl()}/api/auth/validate-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: localCheck.normalizedEmail }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    const data = await res.json().catch(() => ({}));
    if (res.status === 400 && data?.valid === false) {
      return {
        valid: false,
        code: data.code || 'DISPOSABLE_EMAIL',
        message:
          data.message ||
          'Temporary or invalid email domains are not allowed. Please use a real email address.',
        normalizedEmail: localCheck.normalizedEmail,
      };
    }
  } catch {
    // Offline / timeout fallback relies on localCheck
  }

  return localCheck;
}
