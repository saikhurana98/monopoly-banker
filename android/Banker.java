package io.github.saikhurana98.banker;

import android.app.Activity;
import android.nfc.NfcAdapter;
import android.media.AudioAttributes;
import android.media.SoundPool;
import android.content.res.AssetFileDescriptor;
import java.util.HashMap;
import android.os.Bundle;
import android.os.Build;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.widget.FrameLayout;
import android.webkit.*;
import android.content.Intent;
import android.net.Uri;
import java.io.*;
import java.util.Locale;

public final class Banker extends Activity {
    private static final String ROOT="https://appassets.androidplatform.net/";
    private WebView web;
    private SoundPool effects;
    private final HashMap<String,Integer> sounds=new HashMap<>();
    private NfcAdapter adapter;
    private boolean resumed=false;
    private String active;
    private boolean listening;
    private int generation;
    private String previous="";
    private long lastTap;

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        adapter=NfcAdapter.getDefaultAdapter(this);
        AudioAttributes attrs=new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_GAME)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
        effects=new SoundPool.Builder().setMaxStreams(4).setAudioAttributes(attrs).build();
        for(String name:new String[]{"card","key","link","receive","pay","transfer","go","undo","error","reset"}){
            try(AssetFileDescriptor file=getAssets().openFd("assets/"+name+".wav")){
                sounds.put(name,effects.load(file,1));
            }catch(IOException ignored){}
        }
        web=new WebView(this);
        // Keep the entire browser surface inside the usable display. Padding
        // a WebView itself does not reliably move its HTML viewport.
        FrameLayout frame=new FrameLayout(this);
        frame.setBackgroundColor(0xffedf6fb);
        frame.addView(web,FrameLayout.LayoutParams.MATCH_PARENT,FrameLayout.LayoutParams.MATCH_PARENT);
        if(Build.VERSION.SDK_INT>=30) {
            getWindow().setDecorFitsSystemWindows(false);
            getWindow().setStatusBarColor(0x00000000);
            getWindow().setNavigationBarColor(0x00000000);
            frame.setOnApplyWindowInsetsListener((v,w)->{
                android.graphics.Insets safe=w.getInsets(WindowInsets.Type.systemBars()
                        |WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(safe.left,safe.top,safe.right,safe.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(frame);
        if(Build.VERSION.SDK_INT>=30) {
            WindowInsetsController controller=getWindow().getInsetsController();
            int darkIcons=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                    |WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if(controller!=null)controller.setSystemBarsAppearance(darkIcons,darkIcons);
            frame.requestApplyInsets();
        }
        WebSettings config=web.getSettings();
        config.setJavaScriptEnabled(true);
        config.setDomStorageEnabled(true);
        config.setAllowFileAccess(false);
        config.setAllowContentAccess(false);
        config.setBlockNetworkLoads(true);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req){
                Uri uri=req.getUrl();
                if(req.isForMainFrame() && "https".equals(uri.getScheme()) &&
                   "instructions.hasbro.com".equals(uri.getHost())){
                    try{startActivity(new Intent(Intent.ACTION_VIEW,uri));}
                    catch(android.content.ActivityNotFoundException ignored){}
                }
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req){
                String url=req.getUrl().toString();
                if(url.startsWith(ROOT)){
                    String path=req.getUrl().getPath().substring(1);
                    if(path.matches("(assets/)?[a-zA-Z0-9_-]+[.][a-zA-Z0-9]+")) {
                        String ext=path.substring(path.lastIndexOf('.')+1);
                        String mime;
                        switch(ext){
                            case "html": mime="text/html";break;
                            case "js": mime="text/javascript";break;
                            case "css": mime="text/css";break;
                            case "woff2": mime="font/woff2";break;
                            case "webmanifest": mime="application/manifest+json";break;
                            default: mime="image/"+ext;
                        }
                        try{return new WebResourceResponse(mime,mime.startsWith("text/")?"UTF-8":null,getAssets().open(path));}
                        catch(IOException ignored){}
                    }
                }
                return new WebResourceResponse("text/plain","UTF-8",null);
            }
        });
        web.addJavascriptInterface(new Reader(),"BankerReader");
        web.loadUrl(ROOT+"index.html");
    }
    public final class Reader {
        @JavascriptInterface public void sound(String name,int level) {
            runOnUiThread(()->{
                Integer id=sounds.get(name);
                if(!resumed||id==null||effects==null)return;
                float gain=Math.min(100,Math.max(0,level))/100f;
                effects.play(id,gain,gain,1,0,1f);
            });
        }
        @JavascriptInterface public String start(String id) {
            if(!id.matches("[0-9a-f-]{36}"))return "Reopen Scan";
            if(adapter==null)return "NFC unavailable";
            runOnUiThread(()->{active=id;enable();});
            return adapter.isEnabled()?"Ready to scan":"Enable NFC";
        }
        @JavascriptInterface public void stop(){
            runOnUiThread(()->{active=null;disable();});
        }
    }
    private void enable(){
        final String session=active;
        if(adapter==null||!resumed||session==null||listening)return;
        if(!adapter.isEnabled()){status(false);return;}
        final int current=++generation;
        try {
            int flags=NfcAdapter.FLAG_READER_NFC_A|NfcAdapter.FLAG_READER_SKIP_NDEF_CHECK
                    |NfcAdapter.FLAG_READER_NO_PLATFORM_SOUNDS;
            adapter.enableReaderMode(this,tag->{
                byte[] bytes=tag.getId();
                StringBuilder hex=new StringBuilder();
                if(bytes!=null)for(byte b:bytes)hex.append(String.format(Locale.ROOT,"%02X",b & 255));
                runOnUiThread(()->{
                    if(!resumed||!listening||current!=generation||!session.equals(active))return;
                    long now=android.os.SystemClock.elapsedRealtime();
                    if(hex.toString().equals(previous)&&now-lastTap<650)return;
                    previous=hex.toString();
                    lastTap=now;
                    web.evaluateJavascript("window.bankerTap && window.bankerTap('"+session+"','"+hex+"')",null);
                });
            },flags,null);
            listening=true;
            status(true);
        } catch(IllegalStateException|UnsupportedOperationException e){status(false);}
    }
    private void status(boolean enabled){
        web.evaluateJavascript("window.readerStatus && window.readerStatus("+enabled+")",null);
    }
    private void disable(){
        generation++;
        previous="";
        if(listening){
            listening=false;
            adapter.disableReaderMode(this);
        }
    }
    @Override protected void onResume(){super.onResume();resumed=true;enable();}
    @Override protected void onPause(){disable();resumed=false;super.onPause();}
    @Override public void onBackPressed(){
        web.evaluateJavascript("(()=>{if(document.querySelector('dialog').open){closeBox();return true}if(!document.querySelector('main.bank')){document.querySelector('nav .bank').click();return true}return false})()",
          result->{if(!"true".equals(result))moveTaskToBack(true);});
    }
    @Override protected void onDestroy(){web.destroy();effects.release();effects=null;super.onDestroy();}
}
