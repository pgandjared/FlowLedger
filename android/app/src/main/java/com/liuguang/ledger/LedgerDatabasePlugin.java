package com.liuguang.ledger;

import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteDatabaseCorruptException;
import android.database.sqlite.SQLiteOpenHelper;
import android.database.sqlite.SQLiteStatement;
import android.os.Bundle;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONException;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/**
 * An app-private ledger, independent of the WebView profile. No SQL strings or
 * file paths cross the bridge. One settings row + changed records per commit.
 */
@CapacitorPlugin(name = "LedgerDatabase")
public final class LedgerDatabasePlugin extends Plugin {
    private static final Set<String> TABLES = new HashSet<>(Arrays.asList(
        "accounts", "categories", "transactions", "goals", "entries", "budgets"));
    private Helper helper;

    private static final class Helper extends SQLiteOpenHelper {
        Helper(Context ctx) {
            // The Android default handler deletes a corrupted database. Fail closed
            // instead so a read failure can never silently create an empty ledger.
            super(ctx, "flow-ledger.db", null, 1, db -> {
                throw new SQLiteDatabaseCorruptException("Ledger needs recovery");
            });
        }

        @Override public void onConfigure(SQLiteDatabase db) {
            db.execSQL("PRAGMA synchronous=FULL");
        }

        @Override public void onCreate(SQLiteDatabase db) {
            db.execSQL("CREATE TABLE ledger (slot INTEGER PRIMARY KEY CHECK(slot=1), " +
                "revision INTEGER NOT NULL, settings TEXT NOT NULL)");
            db.execSQL("CREATE TABLE records (kind TEXT NOT NULL, id TEXT NOT NULL, " +
                "payload TEXT NOT NULL, PRIMARY KEY(kind,id)) WITHOUT ROWID");
        }

        @Override public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
            throw new IllegalStateException("Unsupported ledger migration");
        }
    }

    @Override public void load() {
        helper = new Helper(getContext().getApplicationContext());
    }

    @Override protected Bundle saveInstanceState() { return null; }
    @Override protected void handleOnDestroy() {
        if (helper != null) helper.close();
    }

    @PluginMethod
    public void read(PluginCall call) {
        try {
            SQLiteDatabase db = helper.getReadableDatabase();
            JSObject result = new JSObject();
            int revision = 0;
            db.beginTransaction();
            try {
                try (Cursor meta = db.rawQuery("SELECT revision,settings FROM ledger WHERE slot=1", null)) {
                    if (meta.moveToFirst()) {
                        revision = meta.getInt(0);
                        if (revision < 1) throw new IllegalStateException();
                        result.put("settings", meta.getString(1));
                    }
                }
                result.put("revision", revision);
                JSArray rows = new JSArray();
                // One small row per record, never a multi-megabyte CursorWindow cell.
                try (Cursor entries = db.rawQuery("SELECT kind,id,payload FROM records ORDER BY kind,id", null)) {
                    while (entries.moveToNext()) {
                        String kind = entries.getString(0);
                        if (revision == 0 || !TABLES.contains(kind)) throw new IllegalStateException();
                        rows.put(new JSArray().put(kind).put(entries.getString(1)).put(entries.getString(2)));
                    }
                }
                result.put("rows", rows);
                db.setTransactionSuccessful();
            } finally {
                db.endTransaction();
            }
            call.resolve(result);
        } catch (RuntimeException e) {
            call.reject("本机账本暂时无法读取，未覆盖原有记录");
        }
    }

    @PluginMethod
    public void commit(PluginCall call) {
        try {
            int expected = call.getInt("revision", -1);
            String settings = call.getString("settings");
            boolean replace = Boolean.TRUE.equals(call.getBoolean("replace"));
            JSArray puts = call.getArray("puts");
            JSArray removes = call.getArray("removes");
            if (expected < 0 || expected == Integer.MAX_VALUE || settings == null || puts == null
                    || removes == null || (expected == 0 && !replace)) throw new IllegalArgumentException();
            SQLiteDatabase db = helper.getWritableDatabase();
            db.beginTransaction();
            try {
                try (Cursor meta = db.rawQuery("SELECT revision FROM ledger WHERE slot=1", null)) {
                    int current = meta.moveToFirst() ? meta.getInt(0) : 0;
                    if (current != expected) {
                        call.reject("账本已在其他窗口更新，请重新打开", "STALE");
                        return;
                    }
                }
                if (replace) db.delete("records", null, null);
                try (SQLiteStatement remove = db.compileStatement("DELETE FROM records WHERE kind=? AND id=?");
                     SQLiteStatement put = db.compileStatement("INSERT OR REPLACE INTO records(kind,id,payload) VALUES(?,?,?)")) {
                    apply(remove, removes, 2);
                    apply(put, puts, 3);
                }
                db.execSQL("INSERT OR REPLACE INTO ledger(slot,revision,settings) VALUES(1,?,?)",
                    new Object[]{expected + 1, settings});
                db.setTransactionSuccessful();
            } finally {
                // Success reaches the UI only after SQLite commits and syncs.
                db.endTransaction();
            }
            call.resolve();
        } catch (RuntimeException | JSONException e) {
            call.reject("本机账本写入失败，请检查可用空间");
        }
    }

    private static void apply(SQLiteStatement statement, JSArray changes, int fields) throws JSONException {
        for (int i = 0; i < changes.length(); i++) {
            JSONArray row = changes.getJSONArray(i);
            if (row.length() != fields || !TABLES.contains(row.getString(0))) throw new IllegalArgumentException();
            for (int n = 0; n < fields; n++) statement.bindString(n + 1, row.getString(n));
            statement.execute();
        }
    }
}

