/**
 * Convertit une chaîne d'expiration au format '15m', '1h', '7d' en secondes.
 * 
 * @example
 * getTtlFromExpiration('15m') // → 900
 * getTtlFromExpiration('1h')  // → 3600
 * 
 * @param expiration - Chaîne au format "{nombre}{unité}" (ex: '15m', '1h')
 * @returns TTL en secondes (défaut: 900 = 15 min)
 */
export function getTtlFromExpiration(expiration: string): number {
    const match = expiration.match(/^(\d+)([smhd])$/);
    if (!match) return 900;

    const value = parseInt(match[1], 10);
    const unit = match[2];

    switch (unit) {
        case 's': return value;
        case 'm': return value * 60;
        case 'h': return value * 3600;
        case 'd': return value * 86400;
        default: return 900;
    }
}