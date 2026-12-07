/**
 * JIDs (Jabber IDs): XMPP addresses, RFC 7622. Format: `[local@]domain[/resource]`.
 *
 * | example                   | name     | identifies                        |
 * |---------------------------|----------|-----------------------------------|
 * | `alice@example.com`       | bare JID | the account                       |
 * | `alice@example.com/phone` | full JID | one connection of the account     |
 */
export type Jid = { local: string | null; domain: string; resource: string | null };

/** Each part has 1 to 1023 bytes (RFC 7622 §3.2-3.4). */
const okLength = (part: string) => {
  const bytes = new TextEncoder().encode(part).length;
  return bytes >= 1 && bytes <= 1023;
};

/**
 * Parses in the order of RFC 7622 §3.1: the resource is everything after the
 * first `/`, the localpart whatever comes before the `@`, the rest is the
 * domain. Localpart and domain are lowercased (`Alice@Example.COM` is
 * `alice@example.com`); the resource keeps its case. `null` when invalid.
 *
 * ponytail: approximates the PRECIS profiles (RFC 8264/8265) and IDNA with
 * toLowerCase + forbidden characters; use a PRECIS library if full Unicode
 * normalization is needed.
 */
export function parseJid(text: string): Jid | null {
  const slash = text.indexOf("/");
  const rest = slash < 0 ? text : text.slice(0, slash);
  const resource = slash < 0 ? null : text.slice(slash + 1);
  const at = rest.indexOf("@");
  const local = at < 0 ? null : rest.slice(0, at);
  // A trailing dot (`example.com.`) is dropped (§3.2).
  const domain = (at < 0 ? rest : rest.slice(at + 1)).replace(/\.$/, "");
  // `:` only appears in bracketed IPv6 literals.
  const ipv6 = domain.startsWith("[") && domain.endsWith("]");

  if (local !== null && (!okLength(local) || /[\s\p{Cc}"&'/:<>@]/u.test(local))) return null;
  if (!okLength(domain) || /[\s\p{Cc}@/\\<>"'&]/u.test(domain)) return null;
  if (domain.includes(":") && !ipv6) return null;
  if (resource !== null && (!okLength(resource) || /\p{Cc}/u.test(resource))) return null;
  return { local: local?.toLowerCase() ?? null, domain: domain.toLowerCase(), resource };
}

/** The bare JID (no resource): the account address. */
export const bareJid = ({ local, domain }: Jid) => (local ? `${local}@${domain}` : domain);

/** `bob` from `bob@localhost/phone`. */
export const localPart = (jid: string) => jid.split("@")[0];
