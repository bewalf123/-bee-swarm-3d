export class InputManager {
  private readonly heldCodes = new Set<string>();
  private jumpEdgePending = false;
  private respawnEdgePending = false;
  private interactEdgePending = false;
  private swingEdgePending = false;

  constructor() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    const code = event.code;
    if (
      code === 'KeyW' ||
      code === 'KeyA' ||
      code === 'KeyS' ||
      code === 'KeyD' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      if (document.body.dataset.state === 'playing') {
        event.preventDefault();
      }
    }

    if (!this.heldCodes.has(code)) {
      if (code === 'Space') {
        this.jumpEdgePending = true;
      } else if (code === 'KeyR') {
        this.respawnEdgePending = true;
      } else if (code === 'KeyE') {
        this.interactEdgePending = true;
      } else if (code === 'KeyF') {
        this.swingEdgePending = true;
      }
    }
    this.heldCodes.add(code);
  };

  private handleKeyUp = (event: KeyboardEvent): void => {
    this.heldCodes.delete(event.code);
  };

  private handleBlur = (): void => {
    this.clearAll();
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearAll();
    }
  };

  public getMoveAxes(): { forward: number; right: number } {
    const forward =
      (this.heldCodes.has('KeyW') || this.heldCodes.has('ArrowUp') ? 1 : 0) -
      (this.heldCodes.has('KeyS') || this.heldCodes.has('ArrowDown') ? 1 : 0);
    const right =
      (this.heldCodes.has('KeyD') || this.heldCodes.has('ArrowRight') ? 1 : 0) -
      (this.heldCodes.has('KeyA') || this.heldCodes.has('ArrowLeft') ? 1 : 0);
    return { forward, right };
  }

  public getCameraTurnAxis(): number {
    return (this.heldCodes.has('KeyQ') ? 1 : 0) - (this.heldCodes.has('KeyC') ? 1 : 0);
  }

  public isJumpHeld(): boolean {
    return this.heldCodes.has('Space');
  }

  public consumeJumpPressed(): boolean {
    const pending = this.jumpEdgePending;
    this.jumpEdgePending = false;
    return pending;
  }

  public consumeRespawnPressed(): boolean {
    const pending = this.respawnEdgePending;
    this.respawnEdgePending = false;
    return pending;
  }

  public consumeInteractPressed(): boolean {
    const pending = this.interactEdgePending;
    this.interactEdgePending = false;
    return pending;
  }

  public consumeSwingPressed(): boolean {
    const pending = this.swingEdgePending;
    this.swingEdgePending = false;
    return pending;
  }

  public clearAll(): void {
    this.heldCodes.clear();
    this.jumpEdgePending = false;
    this.respawnEdgePending = false;
    this.interactEdgePending = false;
    this.swingEdgePending = false;
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener(
      'visibilitychange',
      this.handleVisibilityChange,
    );
    this.clearAll();
  }
}
