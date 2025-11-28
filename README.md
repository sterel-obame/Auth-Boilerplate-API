# 🔐 Auth Boilerplate — NestJS + MongoDB (2025)

Boilerplate d’authentification complet, sécurisé et prêt pour la production.  
Pensé pour construire rapidement des API robustes, scalables et conformes aux bonnes pratiques modernes.

Ce projet inclut :  
- Inscription & Connexion  
- JWT Access & Refresh  
- Vérification d’email  
- Réinitialisation de mot de passe    
- Gestion avancée des utilisateurs  
- Logs d’audit  
- Redis (cache + tokens)  
- Docker  
- Tests  
- Sécurité renforcée (CORS, Helmet, rate limiting)  
- Documentation Swagger  

---

## 🖼️ Aperçu du projet

### **Architecture générale**

![Architecture du projet](./assets/architecture.jpeg)

---

## 🚀 Fonctionnalités principales

### 🔑 Authentication
- JWT (access + refresh)
- Refresh token rotation
- Vérification d’email
- Reset password sécurisé
- Auth local / JWT 
- Guards : `JwtAuthGuard`, `RolesGuard`
- Plate-forme : web / mobile

### 👤 Gestion des utilisateurs
- CRUD utilisateur sécurisé
- DTOs robustes via `class-validator`
- Sérialisation avancée
- Validation pipes
- Transform interceptors

### 💾 Base de données
- MongoDB + MongooseModule
- Schemas : User, Token, AuditLog
- Indexes optimisés  

### ⚙️ Configuration
- Gestion centralisée via `ConfigModule`
- Validation stricte des variables d’environnement (`.env`)

### 🔐 Sécurité & Middleware
- Helmet
- Rate limiting
- CORS configuré
- Logger Nest + Winston
- Exception filters globaux

### 🚨 Audit & Logs
- AuditModule complet  
- Traçabilité action par action (connexion, changement d’email, reset password, etc.)

### ⚡ Redis
- Gestion du cache  
- Stockage des tokens  
- Blacklist / invalidation automatique  

### 🧪 Tests
- Setup Jest intégré
- Tests unitaires
- Tests e2e (optionnel)

---

## 🧱 Structure des modules
Les principaux modules inclus :

- **AppModule**
- **AuthModule**
- **UserModule**
- **DatabaseModule**
- **ConfigModule**
- **Security & Middlewares**
- **RedisModule**
- **AuditModule**

Chaque module est organisé pour garder ton code propre, modulaire et scalable.

---

## 📘 Documentation API — Swagger

![Documentation Swagger](./assets/swagger.jpeg)

La documentation complète de l'API est disponible via Swagger et se génère automatiquement.

---

## 🐳 Docker Support

Ce boilerplate inclut :  
- `docker-compose.yml` (MongoDB + Redis)  
- Scripts d'initialisation  
- Variables d’env config PRÊTES pour prod/dev

---

## 📦 Installation & Lancement

```bash
# Installer dépendances
npm install

# Lancer en dev
npm run start:dev

# Construire pour la prod
npm run build
npm run start:prod
