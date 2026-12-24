package io.github.richesseuni.rhema;

import android.app.job.JobParameters;
import android.app.job.JobService;

/** Cherche une mise à jour quand le téléphone est en Wi-Fi. */
public class Veille extends JobService {
    @Override
    public boolean onStartJob(JobParameters p) {
        MiseAJour.chercher(getApplicationContext(), false, () -> jobFinished(p, false));
        return true;
    }

    @Override public boolean onStopJob(JobParameters p) { return false; }
}
