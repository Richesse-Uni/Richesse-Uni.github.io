package io.github.richesseuni.rhema;

import android.app.Activity;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;

import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

/** La fenêtre « Se connecter avec Google » d'Android. Rhema n'y reçoit que l'identité, jamais le mot de passe. */
final class CompteGoogle {
    private CompteGoogle() {}

    interface Suite { void dire(String cle, Object valeur); }

    static void demander(Activity a, String client, Suite s) {
        Handler h = new Handler(Looper.getMainLooper());
        try {
            GetCredentialRequest q = new GetCredentialRequest.Builder().addCredentialOption(new GetSignInWithGoogleOption.Builder(client).build()).build();
            CredentialManager.create(a).getCredentialAsync(a, q, new CancellationSignal(), h::post, new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override
                public void onResult(GetCredentialResponse r) {
                    Credential k = r.getCredential();
                    if (GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(k.getType())) s.dire("jeton", GoogleIdTokenCredential.createFrom(k.getData()).getIdToken());
                    else s.dire("erreur", k.getType());
                }

                @Override
                public void onError(GetCredentialException e) {
                    Log.w(Etat.TAG, "Connexion Google : " + e.getType(), e);
                    if (e instanceof GetCredentialCancellationException) s.dire("annule", true);
                    else s.dire("erreur", e.getType());
                }
            });
        } catch (RuntimeException e) { // téléphone sans services Google
            Log.w(Etat.TAG, "Connexion Google", e);
            s.dire("erreur", "indisponible");
        }
    }
}
