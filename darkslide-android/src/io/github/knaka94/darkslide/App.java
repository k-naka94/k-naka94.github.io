package io.github.knaka94.darkslide;

import android.app.Application;

public final class App extends Application {
    private Engine engine;
    /** Started on first use, so nothing runs until a screen needs it. */
    synchronized Engine engine() { if (engine == null) engine = new Engine(this); return engine; }
}
