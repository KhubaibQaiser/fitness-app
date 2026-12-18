/**
 * ADR-0029 Decision 1 (Z1): native sends this request header with the value `TOKEN_TRANSPORT_BODY`
 * to get its access and refresh tokens in auth response bodies. The API returns body tokens only
 * to a request that sent it and carried no session cookie; web never sends it.
 */
export const TOKEN_TRANSPORT_HEADER = 'x-token-transport';
export const TOKEN_TRANSPORT_BODY = 'body';
