# o Python do Blender não tem scipy: desfoque gaussiano simples, em numpy
import numpy as np
def borrar(a, s):
    n = int(3 * s) + 1; k = np.exp(-.5 * (np.arange(-n, n + 1) / s) ** 2); k /= k.sum()
    for e in (0, 1): p = np.pad(a, [(n, n) if q == e else (0, 0) for q in (0, 1)], mode='edge'); a = np.apply_along_axis(lambda l: np.convolve(l, k, 'valid'), e, p)
    return a
