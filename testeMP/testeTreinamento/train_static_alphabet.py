#!/usr/bin/env python3
import pandas as pd, joblib
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, accuracy_score

CSV_PATH = "dataset.csv"
MODEL_PATH = "alphabet_rf.joblib"

df = pd.read_csv(CSV_PATH)
X = df.drop(columns=["label"]).values
y = df["label"].values

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, stratify=y, random_state=42)

clf = RandomForestClassifier(
        n_estimators=600, max_depth=None, n_jobs=-1)
clf.fit(X_train, y_train)

print("Acurácia:", accuracy_score(y_test, clf.predict(X_test)))
print(classification_report(y_test, clf.predict(X_test)))

joblib.dump(clf, MODEL_PATH)
print(f"Modelo salvo em {MODEL_PATH}")
