#!/usr/bin/env python3
"""Confronto indipendente GLM con SciPy, per logit e Poisson."""
import json
import subprocess
import numpy as np
from scipy.optimize import root
from scipy.special import expit
from scipy.stats import chi2

js = r'''
const fs=require('fs'),vm=require('vm');global.window=global;
for(const f of ['rng','dist','laws','math'])vm.runInThisContext(fs.readFileSync('src/core/'+f+'.js','utf8'));
SA.registerLab=()=>{};let code=fs.readFileSync('src/labs/12-glm.js','utf8');
code=code.replace("  SA.registerLab('glm', {",`SA._ind={run:function(fam){S=newState({fam:fam,n:50,M:3,seed:2026});step();return {x:Array.from(S.x), y:Array.from(S.last.y), fit:S.last.fit, V:S.infoInv, b:[S.b0,S.b1]};}};\n  SA.registerLab('glm', {`);
vm.runInThisContext(code);process.stdout.write(JSON.stringify(['logit','pois'].map(fam=>Object.assign({fam},SA._ind.run(fam)))));
'''
data=json.loads(subprocess.check_output(['node','-e',js],text=True))
for s in data:
    x=np.asarray(s['x']); y=np.asarray(s['y']); X=np.column_stack([np.ones(len(x)),x]); beta=np.asarray(s['b'])
    mu=expit(X@beta) if s['fam']=='logit' else np.exp(X@beta)
    w=mu*(1-mu) if s['fam']=='logit' else mu
    V=np.linalg.inv(X.T@(w[:,None]*X)); got=s['V']; observed=np.array([[got['v00'],got['v01']],[got['v01'],got['v11']]])
    np.testing.assert_allclose(observed,V,rtol=1e-12,atol=1e-12)
    def score(b):
        m=expit(X@b) if s['fam']=='logit' else np.exp(X@b)
        return X.T@(y-m)
    fit=root(score,np.zeros(2),tol=1e-11)
    assert fit.success and s['fit'] is not None, (s['fam'],fit.message)
    np.testing.assert_allclose([s['fit']['b0'],s['fit']['b1']],fit.x,rtol=1e-9,atol=1e-9)
    for p in (.5,.8,.95,.99):
        radius=np.sqrt(chi2.ppf(p,df=2)); L=np.linalg.cholesky(V)
        for angle in np.linspace(0,2*np.pi,101):
            u=L@(radius*np.array([np.cos(angle),np.sin(angle)]))
            np.testing.assert_allclose(u@np.linalg.solve(V,u),chi2.ppf(p,2),atol=1e-10)
    print('PASS GLM indipendente:',s['fam'],'stima ML, informazione e quattro ellissi')
