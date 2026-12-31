import {
  exportLine,
  formatEnvLines,
  parseEnvLines,
  recipeLine
} from '../session/shell_quote';

describe('session/shell_quote', () => {
  it('exportLine quotes values', () => {
    expect(
      exportLine({ A: 'a b', B: "it's", C: '$HOME', D: '' }, 'sleep 300')
    ).toBe(`export A='a b' B='it'\\''s' C='$HOME' D=''; sleep 300`);
  });

  it('exportLine leaves out an empty part', () => {
    expect(exportLine({}, 'sleep 300')).toBe('sleep 300');
    expect(exportLine({ K: 'v' }, '')).toBe("export K='v'");
    expect(exportLine({}, '')).toBe('');
  });

  // ACC-COPY-173-SESSION
  it('recipeLine prefixes the export line with cd to the cwd', () => {
    expect(recipeLine('/home/lab/work', { K: 'v' }, 'python train.py')).toBe(
      `cd '/home/lab/work' && export K='v'; python train.py`
    );
  });

  // ACC-COPY-174-EMPTY-PARTS
  it('recipeLine leaves out an empty part', () => {
    expect(recipeLine('/tmp', {}, 'sleep 300')).toBe("cd '/tmp' && sleep 300");
    expect(recipeLine('/tmp', { K: 'v' }, '')).toBe(
      "cd '/tmp' && export K='v'"
    );
    expect(recipeLine('/tmp', {}, '')).toBe("cd '/tmp'");
    expect(recipeLine('', { K: 'v' }, 'sleep 300')).toBe(
      "export K='v'; sleep 300"
    );
  });

  // ACC-COPY-175-QUOTING
  it('recipeLine single-quotes spaces, $ and single quotes in cwd and env values', () => {
    expect(recipeLine("/tmp/a b'$c", { A: "it's $HOME" }, 'echo $HOME')).toBe(
      "cd '/tmp/a b'\\''$c' && export A='it'\\''s $HOME'; echo $HOME"
    );
  });

  it('parseEnvLines accepts K=a=b, rejects 1K=x, GITHUB_TOKEN=x and a line without =', () => {
    expect(parseEnvLines('K=a=b\n\nL=\n_X1=y')).toEqual({
      K: 'a=b',
      L: '',
      _X1: 'y'
    });
    expect(parseEnvLines('1K=x')).toBeNull();
    expect(parseEnvLines('K=v\nGITHUB_TOKEN=x')).toBeNull();
    expect(parseEnvLines('my_password=x')).toBeNull();
    expect(parseEnvLines('PWD=/tmp')).toBeNull();
    expect(parseEnvLines('K')).toBeNull();
  });

  it('formatEnvLines reads back through parseEnvLines', () => {
    const env = { K: 'a b', L: 'x=y' };
    expect(formatEnvLines(env)).toBe('K=a b\nL=x=y');
    expect(parseEnvLines(formatEnvLines(env))).toEqual(env);
  });
});
