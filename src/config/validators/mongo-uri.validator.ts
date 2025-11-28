// src/config/validators/mongo-uri.validator.ts
import { registerDecorator, ValidationOptions, ValidationArguments } from 'class-validator';

// Validator personnalisé pour vérifier si une chaîne est une URI MongoDB valide 
export function IsMongoURI(validationOptions?: ValidationOptions) {
    return function (object: Object, propertyName: string) {
        registerDecorator({
            name: 'isMongoURI',
            target: object.constructor,
            propertyName: propertyName,
            options: validationOptions,
            validator: {
                validate(value: any, args: ValidationArguments) {
                    if (typeof value !== 'string') return false;

                    // MongoDB URI peut commencer par :
                    // - mongodb://
                    // - mongodb+srv://
                    const mongoUriRegex = /^mongodb(\+srv)?:\/\/.+$/;

                    return mongoUriRegex.test(value);
                },
                defaultMessage(args: ValidationArguments) {
                    return `${args.property} must be a valid MongoDB URI (e.g., mongodb://... or mongodb+srv://...)`;
                },
            },
        });
    };
}