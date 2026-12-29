import glob, gerber, sys, zipfile
ok = True
for path in sorted(glob.glob('/tmp/fab-out/*')):
    name = path.split('/')[-1]
    if path.endswith('.zip'):
        z = zipfile.ZipFile(path)
        bad = z.testzip()
        print('ZIP ', name, '| entries:', len(z.namelist()), '| CRC:', 'ok' if bad is None else 'FAIL ' + str(bad))
        continue
    try:
        layer = gerber.read(path)
        units = layer.units
        prims = len(getattr(layer, 'primitives', []) or [])
        hits = getattr(layer, 'hits', None)
        extra = ''
        if hits is not None:
            extra = '| drill hits: %d' % len(hits)
        b = layer.bounds
        if b:
            extra += ' | bounds: (%.2f, %.2f)-(%.2f, %.2f)' % (b[0][0], b[0][1], b[1][0], b[1][1])
        print('OK  ', name, '| units:', units, '| primitives:', prims, extra)
    except Exception as e:
        ok = False
        print('FAIL', name, type(e).__name__, e)
sys.exit(0 if ok else 1)
