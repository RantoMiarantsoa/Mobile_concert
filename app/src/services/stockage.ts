import { Preferences } from '@capacitor/preferences';

export async function lire<T>(cle: string, defaut: T, valide: (x: unknown) => x is T): Promise<T>{
    const resultat = await Preferences.get({key:cle});

    if(resultat.value === null){

        return defaut;
    }
    try{
        const parsed:unknown =JSON.parse(resultat.value);
        if(valide(parsed)){
            return parsed;
        }

        return defaut;
    }catch{
        return defaut;
    }
}


export async function ecrire<T>(cle: string, valeur: T): Promise<void>{
    const texte = JSON.stringify(valeur);

     if (texte === undefined) {
        throw new Error("Impossible de convertir la valeur en JSON");
    }

    await Preferences.set({
        key: cle,
        value: texte
    });
}
