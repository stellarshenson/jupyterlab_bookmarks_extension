import { ServerConnection } from '@jupyterlab/services';
import { ISettingRegistry } from '@jupyterlab/settingregistry';
import { JSONExt, PartialJSONObject } from '@lumino/coreutils';
import { compareAndSet, settingsText } from './settings_write';
import { IBookmarks, Node, SectionKey } from './types';

export const PLUGIN_ID =
  '@stellarshenson/jupyterlab-bookmarks-manager-extension:plugin';

/**
 * The setting `bookmarks`. Writes run one after another; each reads the setting,
 * applies its change and saves through the compare-and-set route, so a bookmark
 * another lab window or a CLI run saved at any moment is kept.
 */
export class BookmarkStore {
  constructor(
    private _registry: Pick<
      ISettingRegistry,
      'connector' | 'reload' | 'validator'
    >,
    private _settings: ISettingRegistry.ISettings,
    private _serverSettings: ServerConnection.ISettings
  ) {
    // Another lab window or the CLI can save while this page is hidden; the read waits behind every queued write.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') {
        return;
      }
      this._queue = this._queue
        .then(async () => {
          const { value } = await this._read();
          if (
            !JSONExt.deepEqual(
              value as unknown as PartialJSONObject,
              this._settings.composite.bookmarks!
            )
          ) {
            (await this._registry.reload(PLUGIN_ID)).dispose();
          }
        })
        .catch(reason =>
          console.warn('Could not read the bookmarks again.', reason)
        );
    });
  }

  get bookmarks(): IBookmarks {
    return this._settings.composite.bookmarks as unknown as IBookmarks;
  }

  /** The expressions of the setting `sessionEnvExclude`, read at each capture; the registry updates `composite` on an edit. */
  get sessionEnvExclude(): string[] {
    return (
      (this._settings.composite.sessionEnvExclude as string[] | undefined) ?? []
    );
  }

  /** The setting `recentProxyTtlDays`, read at each record and each render. */
  get recentProxyTtlDays(): number {
    return (
      (this._settings.composite.recentProxyTtlDays as number | undefined) ?? 3
    );
  }

  /** The setting `markColour`, read at each render. */
  get markColour(): string {
    return (
      (this._settings.composite.markColour as string | undefined) ?? 'brand'
    );
  }

  /** Emits after every save, every reload of the setting and a read on a visible page that found other bookmarks. */
  get changed(): ISettingRegistry.ISettings['changed'] {
    return this._settings.changed;
  }

  /** Applies `change` to one section of the setting as the server holds it and saves it; `change` runs again after a save refused for a changed base. */
  update(
    section: SectionKey,
    change: (nodes: Node[]) => Node[]
  ): Promise<void> {
    const write = this._queue.then(async () => {
      await compareAndSet(
        this._serverSettings,
        () => this._read(),
        ({ user, value }) =>
          settingsText({
            ...user,
            bookmarks: {
              ...value,
              [section]: change(value[section])
            } as unknown as PartialJSONObject
          })
      );
      (await this._registry.reload(PLUGIN_ID)).dispose();
    });
    this._queue = write.catch(reason => {
      console.error('The bookmarks were not saved.', reason);
    });
    return this._queue;
  }

  /**
   * The setting as the server holds it now, read past the registry, so `composite` and the panel's
   * list change only with the reload after a saved write, never with a read whose write is refused.
   */
  private async _read() {
    const fresh = (await this._registry.connector.fetch(PLUGIN_ID))!;
    const errors = this._registry.validator.validateData(fresh);
    if (errors) {
      throw new Error(`${PLUGIN_ID} failed to validate: ${fresh.raw}`);
    }
    const { user, composite } = fresh.data;
    const value = composite.bookmarks as unknown as IBookmarks;
    return { raw: fresh.raw, user, value };
  }

  private _queue: Promise<void> = Promise.resolve();
}
