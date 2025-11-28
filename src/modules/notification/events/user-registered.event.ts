export class UserRegisteredEvent {
    constructor(
        public readonly userId: string,
        public readonly email: string,
        public readonly firstName: string,
        public readonly isMobile: boolean,
    ) {}

    // cette classe n'a pas de méthode, elle sert juste de "transport" de données entre le service utilisateur et le listener d'événement
    // Le listener va écouter cet événement et déclencher l'envoi de l'email de bienvenue via le service de notification 
    // OnEvent('user.registered') dans NotificationService gère l'envoi de l'email 
}