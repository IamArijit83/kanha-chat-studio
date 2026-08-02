(function (root) {
  const TIME_RE = /^([01]?\d|2[0-3]):([0-5]\d)$/;
  const MEDIA_FILENAME_RE = /^[\w\-. ]+\.\w+$/;
  const ALLCAPS_RE = /\b[A-Z]{2,}\b/;
  const EMOJI_RE = /\p{Extended_Pictographic}/gu;
  const ALLOWED_LINT_EMOJI = ['😌', '🦚'];
  const REPEATED_PUNCT_RE = /[!?]{2,}|\.{3,}/;
  const LINT_MAX_CHARS = 120;
  const LINT_MAX_SENTENCES = 2;

  function err(line, message) {
    return { line, message };
  }

  function warn(line, message) {
    return { line, message };
  }

  function lintLine(text) {
    const issues = [];
    if (ALLCAPS_RE.test(text)) issues.push('contains ALL-CAPS words');
    const emojis = text.match(EMOJI_RE) || [];
    if (emojis.length > 1) issues.push('has more than one emoji');
    if (emojis.some(e => !ALLOWED_LINT_EMOJI.includes(e))) issues.push('uses an emoji other than 😌 or 🦚');
    const sentenceCount = text.split(/[.!?]+/).map(s => s.trim()).filter(Boolean).length;
    if (sentenceCount > LINT_MAX_SENTENCES || text.length > LINT_MAX_CHARS) issues.push('is long — more than ' + LINT_MAX_SENTENCES + ' sentences or ' + LINT_MAX_CHARS + '+ characters');
    if (REPEATED_PUNCT_RE.test(text)) issues.push('has repeated punctuation (e.g. "!!", "??", "...")');
    return issues;
  }

  function splitLines(text) {
    return String(text).replace(/\r\n/g, '\n').split('\n');
  }

  function parseLines(text) {
    const rawLines = splitLines(text);
    const header = { chat: null, chatLine: null, group: null, groupLine: null, self: null, selfLine: null, time: null, battery: null, speed: null, open: null };
    const statements = [];
    const errors = [];

    rawLines.forEach((rawLine, idx) => {
      const lineNo = idx + 1;
      const line = rawLine.trim();
      if (line === '' || line.startsWith('#')) return;

      if (line.startsWith('@')) {
        const m = line.match(/^@(\w+)\s*(.*)$/);
        if (!m) { errors.push(err(lineNo, 'This line starts with "@" but isn\'t a valid setting. Example: @chat Kanha')); return; }
        const key = m[1].toLowerCase();
        const arg = m[2].trim();
        switch (key) {
          case 'chat':
            if (!arg) { errors.push(err(lineNo, '@chat needs a chat name, like: @chat Kanha')); break; }
            header.chat = arg; header.chatLine = lineNo;
            break;
          case 'group':
            if (!arg) { errors.push(err(lineNo, '@group needs a group name, like: @group Sharma Parivaar')); break; }
            header.group = arg; header.groupLine = lineNo;
            break;
          case 'self':
            if (!arg) { errors.push(err(lineNo, '@self needs a character name, like: @self Montu')); break; }
            header.self = arg; header.selfLine = lineNo;
            break;
          case 'time':
            if (!TIME_RE.test(arg)) { errors.push(err(lineNo, '@time needs 24-hour HH:MM, like: @time 21:04')); break; }
            header.time = arg;
            break;
          case 'battery': {
            const n = Number(arg);
            if (!Number.isFinite(n) || n < 0 || n > 100 || arg === '') { errors.push(err(lineNo, '@battery needs a whole number from 0 to 100, like: @battery 39')); break; }
            header.battery = Math.round(n);
            break;
          }
          case 'speed': {
            const n = Number(arg);
            if (!Number.isFinite(n) || n <= 0 || arg === '') { errors.push(err(lineNo, '@speed needs a positive number, like: @speed 1.0')); break; }
            header.speed = n;
            break;
          }
          case 'open':
            if (arg.toLowerCase() !== 'list') { errors.push(err(lineNo, '@open only supports "list" right now, like: @open list')); break; }
            header.open = 'list';
            break;
          default:
            errors.push(err(lineNo, 'Unknown script setting "@' + m[1] + '" on this line.'));
        }
        return;
      }

      if (line.startsWith('[')) {
        const m = line.match(/^\[(\w+)(?:\s+(.*))?\]\s*$/);
        if (!m) { errors.push(err(lineNo, 'This instruction is missing its closing "]" or has extra text after it.')); return; }
        const key = m[1].toLowerCase();
        const rest = (m[2] || '').trim();

        switch (key) {
          case 'pause': {
            const n = Number(rest);
            if (!Number.isFinite(n) || n <= 0 || rest === '') { errors.push(err(lineNo, '[pause] needs a number of seconds, like: [pause 2.5]')); break; }
            statements.push({ type: 'pause', seconds: n, line: lineNo });
            break;
          }
          case 'typing': {
            const tm = rest.match(/^(\S+)\s+([\d.]+)$/);
            if (!tm) { errors.push(err(lineNo, '[typing] needs a name and seconds, like: [typing Kanha 3]')); break; }
            const seconds = Number(tm[2]);
            if (!Number.isFinite(seconds) || seconds <= 0) { errors.push(err(lineNo, '[typing] needs a positive number of seconds, like: [typing Kanha 3]')); break; }
            statements.push({ type: 'typing', who: tm[1], seconds, line: lineNo });
            break;
          }
          case 'notype':
            if (rest) { errors.push(err(lineNo, '[notype] doesn\'t take any extra text.')); break; }
            statements.push({ type: 'notype', line: lineNo });
            break;
          case 'seen':
            if (rest) { errors.push(err(lineNo, '[seen] doesn\'t take any extra text.')); break; }
            statements.push({ type: 'seen', line: lineNo });
            break;
          case 'delivered':
            if (rest) { errors.push(err(lineNo, '[delivered] doesn\'t take any extra text.')); break; }
            statements.push({ type: 'delivered', line: lineNo });
            break;
          case 'status': {
            const sm = rest.match(/^(\S+)\s+(online|offline|lastseen)(?:\s+(\S+))?$/i);
            if (!sm) { errors.push(err(lineNo, '[status] needs a name and online/offline/lastseen, like: [status Kanha online]')); break; }
            const state = sm[2].toLowerCase();
            let detail = null;
            if (state === 'lastseen') {
              if (!sm[3] || !TIME_RE.test(sm[3])) { errors.push(err(lineNo, '[status ... lastseen] needs a 24-hour time, like: [status Kanha lastseen 21:03]')); break; }
              detail = sm[3];
            } else if (sm[3]) {
              errors.push(err(lineNo, '[status ... ' + state + '] doesn\'t take extra text.')); break;
            }
            statements.push({ type: 'status', who: sm[1], state, detail, line: lineNo });
            break;
          }
          case 'date':
            if (!rest) { errors.push(err(lineNo, '[date] needs a label, like: [date Yesterday]')); break; }
            statements.push({ type: 'date', text: rest, line: lineNo });
            break;
          case 'system':
            if (!rest) { errors.push(err(lineNo, '[system] needs a message, like: [system You added Kanha]')); break; }
            statements.push({ type: 'system', text: rest, line: lineNo });
            break;
          case 'voicenote': {
            const vm = rest.match(/^(\S+)\s+(\S+)$/);
            if (!vm) { errors.push(err(lineNo, '[voicenote] needs a name and filename, like: [voicenote Kanha vn_ep1.mp3]')); break; }
            if (!MEDIA_FILENAME_RE.test(vm[2])) { errors.push(err(lineNo, '"' + vm[2] + '" doesn\'t look like a filename with an extension, like vn_ep1.mp3')); break; }
            statements.push({ type: 'voicenote', who: vm[1], filename: vm[2], line: lineNo });
            break;
          }
          case 'image': {
            const im = rest.match(/^(\S+)\s+(\S+)(?:\s+"([^"]*)")?$/);
            if (!im) { errors.push(err(lineNo, '[image] needs a name and filename, like: [image Montu meme1.jpg]')); break; }
            if (!MEDIA_FILENAME_RE.test(im[2])) { errors.push(err(lineNo, '"' + im[2] + '" doesn\'t look like a filename with an extension, like meme1.jpg')); break; }
            statements.push({ type: 'image', who: im[1], filename: im[2], caption: im[3] || null, line: lineNo });
            break;
          }
          case 'deleted': {
            const dm = rest.match(/^(\S+)$/);
            if (!dm) { errors.push(err(lineNo, '[deleted] needs just a name, like: [deleted Kanha]')); break; }
            statements.push({ type: 'deleted', who: dm[1], line: lineNo });
            break;
          }
          default:
            errors.push(err(lineNo, 'Unknown instruction "[' + m[1] + ']" on this line.'));
        }
        return;
      }

      const colonIdx = line.indexOf(':');
      if (colonIdx > 0) {
        const name = line.slice(0, colonIdx).trim();
        const text = line.slice(colonIdx + 1).replace(/^\s/, '');
        if (!name) { errors.push(err(lineNo, 'A message line needs a speaker name before the ":".')); return; }
        statements.push({ type: 'message', who: name, text, line: lineNo });
        return;
      }

      errors.push(err(lineNo, 'This line isn\'t understood — is it missing a ":" for a message, or "[ ]" for an instruction?'));
    });

    return { header, statements, errors, rawText: text };
  }

  function validate(text, ctx) {
    ctx = ctx || {};
    const contacts = ctx.contacts || [];
    const chats = ctx.chats || [];
    const settings = ctx.settings || {};
    const expectedChatId = ctx.expectedChatId || null;

    const parsed = parseLines(text);
    const errors = parsed.errors.slice();
    const header = parsed.header;

    if (!header.chat && !header.group) {
      errors.unshift(err(1, 'Add "@chat <ChatName>" (for a one-to-one chat) or "@group <GroupName>" at the top of the script to say which chat this plays in.'));
    } else if (header.chat && header.group) {
      errors.push(err(Math.max(header.chatLine || 1, header.groupLine || 1), 'A script can\'t use both @chat and @group — pick one.'));
    }

    function availableNamesHint() {
      const dms = chats.filter(c => c.type === 'dm').map(c => c.name);
      const groups = chats.filter(c => c.type === 'group').map(c => c.name);
      const parts = [];
      if (dms.length) parts.push('one-to-one chats: ' + dms.join(', '));
      if (groups.length) parts.push('groups: ' + groups.join(', '));
      if (!parts.length) return ' There are no chats set up yet — create one in the Chats tab first.';
      return ' Available ' + parts.join('; ') + '.';
    }

    let resolvedChat = null;
    if (header.chat) {
      const anyMatch = chats.find(c => c.name.toLowerCase() === header.chat.toLowerCase());
      if (anyMatch && anyMatch.type !== 'dm') {
        errors.push(err(header.chatLine || 1, '"' + header.chat + '" is a group — use @group instead of @chat.'));
      } else if (anyMatch) {
        resolvedChat = anyMatch;
        if (expectedChatId && resolvedChat.id !== expectedChatId) {
          errors.push(err(header.chatLine || 1, 'This script says @chat "' + header.chat + '" but it\'s linked to a different chat in the Studio. Fix @chat or re-link the script.'));
        }
      } else {
        errors.push(err(header.chatLine || 1, 'No chat named "' + header.chat + '" was found.' + availableNamesHint()));
      }
    } else if (header.group) {
      const anyMatch = chats.find(c => c.name.toLowerCase() === header.group.toLowerCase());
      if (anyMatch && anyMatch.type !== 'group') {
        errors.push(err(header.groupLine || 1, '"' + header.group + '" is a one-to-one chat — use @chat instead of @group.'));
      } else if (anyMatch) {
        resolvedChat = anyMatch;
        if (expectedChatId && resolvedChat.id !== expectedChatId) {
          errors.push(err(header.groupLine || 1, 'This script says @group "' + header.group + '" but it\'s linked to a different chat in the Studio. Fix @group or re-link the script.'));
        }
      } else {
        errors.push(err(header.groupLine || 1, 'No group named "' + header.group + '" was found.' + availableNamesHint()));
      }
    }

    const members = resolvedChat ? resolvedChat.memberIds.map(id => contacts.find(c => c.id === id)).filter(Boolean) : [];
    const nameToMember = {};
    members.forEach(m => { nameToMember[m.name.toLowerCase()] = m; });

    let selfContact = null;
    if (resolvedChat) {
      if (header.self) {
        selfContact = nameToMember[header.self.toLowerCase()];
        if (!selfContact) {
          errors.push(err(header.selfLine, 'Unknown speaker "' + header.self + '" for @self — this name isn\'t in the chat "' + resolvedChat.name + '".'));
        }
      } else if (settings.selfContactId) {
        selfContact = members.find(m => m.id === settings.selfContactId) || null;
        if (!selfContact) {
          errors.push(err(1, 'This chat\'s members don\'t include your Self character. Add @self <Name> to this script, or fix the chat in the Chats tab.'));
        }
      } else {
        errors.push(err(1, 'No "Self" character is set. Mark one in the Chats tab, or add @self <Name> to this script.'));
      }
    }

    const mediaFilenames = new Set((ctx.mediaFilenames || []).map(f => f.toLowerCase()));

    parsed.statements.forEach(st => {
      if (!resolvedChat) return;
      let who = null;
      if (st.type === 'message' || st.type === 'typing' || st.type === 'status' || st.type === 'voicenote' || st.type === 'image' || st.type === 'deleted') who = st.who;
      if (who && !nameToMember[who.toLowerCase()]) {
        errors.push(err(st.line, 'Unknown speaker "' + who + '" — this name isn\'t in the chat "' + resolvedChat.name + '". Check Cast/Chats.'));
      }
      if ((st.type === 'voicenote' || st.type === 'image') && !mediaFilenames.has(st.filename.toLowerCase())) {
        errors.push(err(st.line, '"' + st.filename + '" isn\'t in the Media Bin yet — upload it there first, or check the spelling.'));
      }
    });

    errors.sort((a, b) => (a.line || 0) - (b.line || 0));

    const warnings = [];
    if (resolvedChat && ctx.registerLintContactId) {
      const voice = members.find(m => m.id === ctx.registerLintContactId);
      if (voice) {
        parsed.statements.forEach(st => {
          if (st.type !== 'message' || st.who.toLowerCase() !== voice.name.toLowerCase()) return;
          lintLine(st.text).forEach(issue => {
            warnings.push(warn(st.line, voice.name + '\'s line ' + issue + '.'));
          });
        });
      }
    }
    warnings.sort((a, b) => (a.line || 0) - (b.line || 0));

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      header,
      statements: parsed.statements,
      rawText: text,
      resolvedChat,
      selfContact,
      members
    };
  }

  const Parser = { validate, parseLines };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Parser;
  } else {
    root.KC = root.KC || {};
    root.KC.Parser = Parser;
  }
})(typeof window !== 'undefined' ? window : globalThis);
