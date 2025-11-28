// src/modules/user/enums/role.enum.ts
export enum Role {
    USER = 'user',
    ADMIN = 'admin',
    MODERATOR = 'moderator',
}

export const DEFAULT_ROLE = Role.USER;
export const ROLES = Object.values(Role);