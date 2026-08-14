import { useEffect, useRef } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { translateAdminText } from './adminI18n';

const TRANSLATABLE_ATTRIBUTES = ['placeholder', 'title', 'aria-label'];

export default function AdminAutoTranslate() {
    const { language } = useLanguage();
    const textOriginals = useRef(new WeakMap());
    const attrOriginals = useRef(new WeakMap());

    useEffect(() => {
        const root = document.querySelector('.ap-layout');
        if (!root) return undefined;

        let applying = false;

        const translateTextNode = (node) => {
            if (!node?.parentElement) return;
            if (['SCRIPT', 'STYLE'].includes(node.parentElement.tagName)) return;

            const current = node.nodeValue || '';
            let original = textOriginals.current.get(node);

            if (original === undefined) {
                original = current;
                textOriginals.current.set(node, original);
            } else if (language === 'vi' && current !== translateAdminText(original)) {
                // React có thể vừa cập nhật một text node động khi đang ở VI.
                original = current;
                textOriginals.current.set(node, original);
            } else if (
                language === 'en'
                && current !== translateAdminText(original)
                && current !== original
            ) {
                // React vừa thay nội dung động trong lúc giao diện đang ở EN.
                original = current;
                textOriginals.current.set(node, original);
            }

            const next = language === 'en' ? translateAdminText(original) : original;
            if (node.nodeValue !== next) node.nodeValue = next;
        };

        const translateAttributes = (element) => {
            if (!(element instanceof Element)) return;

            let originals = attrOriginals.current.get(element);
            if (!originals) {
                originals = new Map();
                attrOriginals.current.set(element, originals);
            }

            TRANSLATABLE_ATTRIBUTES.forEach((attribute) => {
                if (!element.hasAttribute(attribute)) return;

                const current = element.getAttribute(attribute) || '';
                let original = originals.get(attribute);

                if (original === undefined) {
                    original = current;
                    originals.set(attribute, original);
                } else if (language === 'vi' && current !== translateAdminText(original)) {
                    original = current;
                    originals.set(attribute, original);
                } else if (
                    language === 'en'
                    && current !== translateAdminText(original)
                    && current !== original
                ) {
                    original = current;
                    originals.set(attribute, original);
                }

                const next = language === 'en' ? translateAdminText(original) : original;
                if (current !== next) element.setAttribute(attribute, next);
            });
        };

        const walk = (node) => {
            if (node.nodeType === Node.TEXT_NODE) {
                translateTextNode(node);
                return;
            }

            if (node.nodeType !== Node.ELEMENT_NODE) return;
            translateAttributes(node);
            node.childNodes.forEach(walk);
        };

        const apply = (node = root) => {
            if (applying) return;
            applying = true;
            try {
                walk(node);
            } finally {
                applying = false;
            }
        };

        apply(root);

        const observer = new MutationObserver((mutations) => {
            if (applying) return;

            mutations.forEach((mutation) => {
                if (mutation.type === 'characterData') {
                    apply(mutation.target);
                    return;
                }

                if (mutation.type === 'attributes') {
                    apply(mutation.target);
                    return;
                }

                mutation.addedNodes.forEach((node) => apply(node));
            });
        });

        observer.observe(root, {
            subtree: true,
            childList: true,
            characterData: true,
            attributes: true,
            attributeFilter: TRANSLATABLE_ATTRIBUTES,
        });

        return () => observer.disconnect();
    }, [language]);

    return null;
}
